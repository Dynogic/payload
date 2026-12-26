import type { DeepPartial } from 'ts-essentials'

import type { UserSession } from '../../../auth/types.js'
import type { Args } from '../../../fields/hooks/beforeChange/index.js'
import type {
  CollectionSlug,
  FileToSave,
  SanitizedConfig,
  TypedFallbackLocale,
} from '../../../index.js'
import type {
  JsonObject,
  Payload,
  PayloadRequest,
  PopulateType,
  SelectType,
  TransformCollectionWithSelect,
} from '../../../types/index.js'
import type {
  DataFromCollectionSlug,
  SanitizedCollectionConfig,
  SelectFromCollectionSlug,
  TypeWithID,
} from '../../config/types.js'

import { ensureUsernameOrEmail } from '../../../auth/ensureUsernameOrEmail.js'
import { removeExpiredSessions } from '../../../auth/sessions.js'
import { generatePasswordSaltHash } from '../../../auth/strategies/local/generatePasswordSaltHash.js'
import { afterChange } from '../../../fields/hooks/afterChange/index.js'
import { afterRead } from '../../../fields/hooks/afterRead/index.js'
import { beforeChange } from '../../../fields/hooks/beforeChange/index.js'
import { beforeValidate } from '../../../fields/hooks/beforeValidate/index.js'
import { deepCopyObjectSimple, getLatestCollectionVersion, saveVersion } from '../../../index.js'
import { deleteAssociatedFiles } from '../../../uploads/deleteAssociatedFiles.js'
import { uploadFiles } from '../../../uploads/uploadFiles.js'
import { checkDocumentLockStatus } from '../../../utilities/checkDocumentLockStatus.js'
import { getTopLevelFieldNames } from '../../../utilities/getTopLevelFieldNames.js'
import {
  hasDraftsEnabled,
  hasDraftValidationEnabled,
  hasLocalizeStatusEnabled,
} from '../../../utilities/getVersionsConfig.js'
import { isConfirmedAbort } from '../../../utilities/isConfirmedAbort.js'
import { mergeLocalizedData } from '../../../utilities/mergeLocalizedData.js'
import { sanitizeInternalFields } from '../../../utilities/sanitizeInternalFields.js'
import {
  buildAllLocalesPublicationHookDoc,
  getAllLocalesPublicationStatus,
  hasAuthorizedAllLocalesPublicationStatus,
  validateAllLocalesPublicationFlags,
} from '../../../versions/allLocalesPublicationStatus.js'
import {
  claimLatestVersion,
  releaseVersionClaim,
  VersionClaimLost,
} from '../../../versions/claimLatestVersion.js'
import { isUnchangedDraft } from '../../../versions/isUnchangedDraft.js'
import { readVersionRevOf } from '../../../versions/readVersionRev.js'

export type SharedUpdateDocumentArgs<TSlug extends CollectionSlug> = {
  autosave: boolean
  /**
   * Fork #133: `docWithLocales` is the document's latest version as read for this update, so the
   * write is conditional on it (`claimLatestVersion`): when a newer version was stored after the
   * read, nothing is written and `VersionClaimLost` is thrown for the caller to re-run the update.
   */
  claimReadVersion?: boolean
  collectionConfig: SanitizedCollectionConfig
  config: SanitizedConfig
  data: DeepPartial<DataFromCollectionSlug<TSlug>>
  depth: number
  docWithLocales: JsonObject & TypeWithID
  draftArg: boolean
  fallbackLocale: TypedFallbackLocale
  filesToUpload: FileToSave[]
  id: number | string
  locale: string
  /**
   * Fork #144: called once the update's own write is done. From here on its hooks may hand work to
   * something outside the database, so the caller never runs the update again.
   */
  onWritten?: () => void
  overrideAccess: boolean
  overrideLock: boolean
  payload: Payload
  populate?: PopulateType
  publishAllLocales?: boolean
  publishSpecificLocale?: string
  req: PayloadRequest
  select: SelectType
  showHiddenFields: boolean
  unpublishAllLocales?: boolean
}

/**
 * Fork #144: the `updatedAt` the document must still carry when it is written, or `undefined` when
 * the write needs no such condition: the update runs in a transaction (the database itself refuses
 * the second of two writers), or the collection has drafts (`claimLatestVersion`), or the document
 * carries no time.
 */
const updatedAtToHold = async ({
  collectionConfig,
  docWithLocales,
  req,
}: {
  collectionConfig: SanitizedCollectionConfig
  docWithLocales: JsonObject
  req: PayloadRequest
}): Promise<string | undefined> => {
  if (hasDraftsEnabled(collectionConfig) || !collectionConfig.timestamps) {
    return undefined
  }

  if (await req.transactionID) {
    return undefined
  }

  return typeof docWithLocales.updatedAt === 'string' ? docWithLocales.updatedAt : undefined
}

/**
 * This function is used to update a document in the DB and return the result.
 *
 * It runs the following hooks in order:
 * - beforeValidate - Fields
 * - beforeValidate - Collection
 * - beforeChange - Collection
 * - beforeChange - Fields
 * - afterRead - Fields
 * - afterRead - Collection
 * - afterChange - Fields
 * - afterChange - Collection
 */
export const updateDocument = async <
  TSlug extends CollectionSlug,
  TSelect extends SelectFromCollectionSlug<TSlug> = SelectType,
>({
  id,
  autosave,
  claimReadVersion = false,
  collectionConfig,
  config,
  data,
  depth,
  docWithLocales,
  draftArg,
  fallbackLocale,
  filesToUpload,
  locale,
  onWritten,
  overrideAccess,
  overrideLock,
  payload,
  populate,
  publishAllLocales: publishAllLocalesArg,
  publishSpecificLocale,
  req,
  select,
  showHiddenFields,
  unpublishAllLocales: unpublishAllLocalesArg,
}: SharedUpdateDocumentArgs<TSlug>): Promise<TransformCollectionWithSelect<TSlug, TSelect>> => {
  validateAllLocalesPublicationFlags({
    publishAllLocales: publishAllLocalesArg,
    unpublishAllLocales: unpublishAllLocalesArg,
  })

  const publishAllLocales =
    !draftArg && (publishAllLocalesArg ?? !hasLocalizeStatusEnabled(collectionConfig))
  const unpublishAllLocales =
    typeof unpublishAllLocalesArg === 'string'
      ? unpublishAllLocalesArg === 'true'
      : !!unpublishAllLocalesArg
  const allLocalesPublicationStatus = getAllLocalesPublicationStatus({
    hasLocalizedStatus: Boolean(config.localization && hasLocalizeStatusEnabled(collectionConfig)),
    publishAllLocales,
    unpublishAllLocales,
  })
  const isSavingDraft =
    Boolean(draftArg && hasDraftsEnabled(collectionConfig)) &&
    data._status !== 'published' &&
    !publishAllLocales
  if (allLocalesPublicationStatus || isSavingDraft) {
    data._status = allLocalesPublicationStatus ?? 'draft'
  }

  // /////////////////////////////////////
  // Handle potentially locked documents
  // /////////////////////////////////////

  await checkDocumentLockStatus({
    id,
    collectionSlug: collectionConfig.slug,
    lockErrorMessage: `Document with ID ${id} is currently locked by another user and cannot be updated.`,
    overrideLock,
    req,
  })

  const originalDoc = await afterRead({
    collection: collectionConfig,
    context: req.context,
    depth: 0,
    doc: deepCopyObjectSimple(docWithLocales),
    draft: draftArg,
    fallbackLocale: id ? null : fallbackLocale,
    global: null,
    locale,
    overrideAccess: true,
    req,
    showHiddenFields: true,
  })

  const isRestoringDraftFromTrash = Boolean(originalDoc?.deletedAt) && data?._status !== 'published'
  const shouldLimitValidationToSubmittedFields =
    (collectionConfig.trash && (Boolean(data?.deletedAt) || isRestoringDraftFromTrash)) ||
    unpublishAllLocales
  const submittedTopLevelFieldNames = shouldLimitValidationToSubmittedFields
    ? getTopLevelFieldNames(data)
    : undefined

  if (collectionConfig.auth) {
    ensureUsernameOrEmail<TSlug>({
      authOptions: collectionConfig.auth,
      collectionSlug: collectionConfig.slug,
      data,
      operation: 'update',
      originalDoc,
      req,
    })
  }

  // /////////////////////////////////////
  // Delete any associated files
  // /////////////////////////////////////

  // When saving a draft on a document whose latest version is published, the file
  // referenced by docWithLocales is still actively used by the published main document.
  // Deleting it here would break the published document's file even though no publish
  // is happening. Only skip deletion in this case; when the latest version is already a
  // draft, it is safe to delete the old draft file as it is being replaced.
  const isDraftOverPublished = isSavingDraft && docWithLocales._status === 'published'

  if (!isDraftOverPublished) {
    await deleteAssociatedFiles({
      collectionConfig,
      config,
      doc: docWithLocales,
      files: filesToUpload,
      overrideDelete: false,
      req,
    })
  }

  // /////////////////////////////////////
  // beforeValidate - Fields
  // /////////////////////////////////////

  let statusFieldAccess = false
  const publicationFieldPolicyDoc = buildAllLocalesPublicationHookDoc({
    doc: originalDoc,
    docWithLocales,
    status: allLocalesPublicationStatus,
  })

  data = await beforeValidate<DeepPartial<DataFromCollectionSlug<TSlug>>>({
    id,
    collection: collectionConfig,
    context: req.context,
    data,
    doc: originalDoc,
    docForHooks: publicationFieldPolicyDoc,
    global: null,
    onFieldAccess: ({ accessResult, path }) => {
      if (path === '_status') {
        statusFieldAccess = accessResult
      }
    },
    operation: 'update',
    overrideAccess,
    req,
  })

  const password = data?.password
  const shouldSavePassword = Boolean(
    password &&
      collectionConfig.auth &&
      (!collectionConfig.auth.disableLocalStrategy ||
        (typeof collectionConfig.auth.disableLocalStrategy === 'object' &&
          collectionConfig.auth.disableLocalStrategy.enableFields)) &&
      !isSavingDraft,
  )

  const publicationStatusIsAuthorized =
    statusFieldAccess && data._status === allLocalesPublicationStatus

  const publicationHookDoc = buildAllLocalesPublicationHookDoc({
    doc: originalDoc,
    docWithLocales,
    status: publicationStatusIsAuthorized ? allLocalesPublicationStatus : undefined,
  })

  // /////////////////////////////////////
  // beforeValidate - Collection
  // /////////////////////////////////////

  if (collectionConfig.hooks?.beforeValidate?.length) {
    for (const hook of collectionConfig.hooks.beforeValidate) {
      data =
        (await hook({
          collection: collectionConfig,
          context: req.context,
          data,
          operation: 'update',
          originalDoc: publicationHookDoc,
          req,
        })) || data
    }
  }

  // /////////////////////////////////////
  // Write files to local storage
  // /////////////////////////////////////

  if (!collectionConfig.upload.disableLocalStorage) {
    await uploadFiles(payload, filesToUpload, req)
  }

  // /////////////////////////////////////
  // beforeChange - Collection
  // /////////////////////////////////////

  if (collectionConfig.hooks?.beforeChange?.length) {
    for (const hook of collectionConfig.hooks.beforeChange) {
      data =
        (await hook({
          collection: collectionConfig,
          context: req.context,
          data,
          operation: 'update',
          originalDoc: publicationHookDoc,
          req,
        })) || data
    }
  }

  const publicationData = { ...data }

  // /////////////////////////////////////
  // beforeChange - Fields
  // /////////////////////////////////////

  const beforeChangeArgs: Args<DataFromCollectionSlug<TSlug>> = {
    id,
    collection: collectionConfig,
    context: req.context,
    data: { ...data, id },
    doc: publicationHookDoc,
    docWithLocales,
    fieldsToValidate: submittedTopLevelFieldNames,
    global: null,
    operation: 'update',
    overrideAccess,
    req,
    // only skip validation for drafts when draft validation is false
    skipValidation: isSavingDraft && !hasDraftValidationEnabled(collectionConfig),
  }

  // /////////////////////////////////////
  // Handle Localized Data Merging
  // /////////////////////////////////////

  let statusFieldValue: unknown

  let result: JsonObject = await beforeChange({
    ...beforeChangeArgs,
    onDataProcessed: (processedData) => {
      statusFieldValue = processedData._status
    },
  })

  const hasAuthorizedPublicationStatus = hasAuthorizedAllLocalesPublicationStatus({
    data: publicationData,
    fieldAccessDenied: !statusFieldAccess,
    fieldValue: statusFieldValue,
    status: allLocalesPublicationStatus,
  })
  if (
    allLocalesPublicationStatus &&
    !hasAuthorizedPublicationStatus &&
    typeof statusFieldValue === 'undefined' &&
    typeof docWithLocales._status === 'object' &&
    docWithLocales._status !== null
  ) {
    result._status = { ...docWithLocales._status }
  }

  let snapshotToSave: JsonObject | undefined

  if (config.localization && collectionConfig.versions) {
    let snapshotData: JsonObject | undefined
    let currentDoc

    if (hasLocalizeStatusEnabled(collectionConfig)) {
      if (hasAuthorizedPublicationStatus) {
        let accessibleLocaleCodes = config.localization.localeCodes

        if (config.localization.filterAvailableLocales) {
          const filteredLocales = await config.localization.filterAvailableLocales({
            locales: config.localization.locales,
            req,
          })
          accessibleLocaleCodes = filteredLocales.map((locale) =>
            typeof locale === 'string' ? locale : locale.code,
          )
        }

        if (typeof result._status !== 'object' || result._status === null) {
          result._status = {}
        }

        for (const localeCode of accessibleLocaleCodes) {
          result._status[localeCode] = unpublishAllLocales ? 'draft' : 'published'
        }
      } else if (!isSavingDraft) {
        // publishing a single locale
        currentDoc = await payload.db.findOne<DataFromCollectionSlug<TSlug>>({
          collection: collectionConfig.slug,
          req,
          where: { id: { equals: id } },
        })
        snapshotData = result
      }
    } else if (publishSpecificLocale) {
      // previous way of publishing a single locale
      currentDoc = await getLatestCollectionVersion({
        id,
        config: collectionConfig,
        payload,
        published: true,
        query: {
          collection: collectionConfig.slug,
          locale: 'all',
          req,
          where: { id: { equals: id } },
        },
        req,
      })
      snapshotData = {
        ...result,
        _status: 'draft',
      }
    }

    if (snapshotData) {
      snapshotToSave = deepCopyObjectSimple(snapshotData || {})

      result = mergeLocalizedData({
        configBlockReferences: config.blocks,
        dataWithLocales: result || {},
        docWithLocales: currentDoc || {},
        fields: collectionConfig.fields,
        selectedLocales: [locale],
      })
    }
  }

  const dataToUpdate: JsonObject = { ...result }

  // /////////////////////////////////////
  // Handle potential password update
  // /////////////////////////////////////

  if (shouldSavePassword && typeof password === 'string') {
    const { hash, salt } = await generatePasswordSaltHash({
      collection: collectionConfig,
      password,
      req,
    })
    dataToUpdate.salt = salt
    dataToUpdate.hash = hash
    delete dataToUpdate.password
    delete data.password

    if (collectionConfig.auth?.useSessions) {
      const currentSid =
        req.user?.collection === collectionConfig.slug && String(req.user.id) === String(id)
          ? req.user._sid
          : undefined
      const existingSessions = removeExpiredSessions(
        (docWithLocales.sessions as undefined | UserSession[]) ?? [],
      )

      dataToUpdate.sessions = currentSid
        ? existingSessions.filter((session) => session.id === currentSid)
        : []
    }
  }

  // /////////////////////////////////////
  // Claim the version this update read (fork #133)
  // /////////////////////////////////////

  // Nothing is written before the claim: an update that lost its version throws here, and its
  // caller re-runs it, hooks and all, over the version that superseded it.
  const claim = claimReadVersion
    ? await claimLatestVersion({
        id,
        collection: collectionConfig,
        payload,
        readRev: readVersionRevOf(docWithLocales),
        readUpdatedAt: docWithLocales.updatedAt,
        req,
      })
    : null

  // /////////////////////////////////////
  // A draft save that changes nothing writes nothing (fork #141)
  // /////////////////////////////////////

  // The claim confirmed that `docWithLocales` IS the latest version row's data, at the revision
  // read. A draft save whose version data equals it (bookkeeping aside, and a draft over the
  // published version counting as that version) would only add a version row that changes
  // nothing, which every reader of the versions takes as "unpublished changes". A publish, an
  // unpublish, a locale snapshot and a save carrying a file always write.
  const writesNothing =
    claim !== null &&
    isSavingDraft &&
    filesToUpload.length === 0 &&
    !snapshotToSave &&
    !publishSpecificLocale &&
    !unpublishAllLocales &&
    isUnchangedDraft({
      incoming: result,
      schema: {
        blocks: payload.blocks,
        fields: collectionConfig.flattenedFields,
        localized: Boolean(config.localization),
      },
      stored: docWithLocales,
    })

  if (writesNothing) {
    await releaseVersionClaim({ claim, collection: collectionConfig, payload, req })

    // The answer (and every hook after this point) is the document as the save would have written
    // it, its `_status` the save's, so a hook sees what it saw before #141; its timestamps are the
    // stored version's, since nothing was stamped (a client's stale-data check keys on them).
    result = {
      ...sanitizeInternalFields(result),
      id,
      createdAt: docWithLocales.createdAt ?? result.createdAt,
      updatedAt: docWithLocales.updatedAt ?? result.updatedAt,
    }
  } else {
    try {
      // /////////////////////////////////////
      // Update
      // /////////////////////////////////////

      if (!isSavingDraft) {
        // Ensure updatedAt date is always updated
        const now = Date.now()
        const readUpdatedAt = await updatedAtToHold({ collectionConfig, docWithLocales, req })

        if (readUpdatedAt === undefined) {
          dataToUpdate.updatedAt = new Date(now).toISOString()
          result = await req.payload.db.updateOne({
            id,
            collection: collectionConfig.slug,
            data: dataToUpdate,
            locale,
            req,
          })
        } else {
          // Another save that read the same copy must find a different time, also when both fall
          // in one millisecond.
          const isSameInstant = now === new Date(readUpdatedAt).getTime()
          dataToUpdate.updatedAt = new Date(isSameInstant ? now + 1 : now).toISOString()
          const written = await req.payload.db.updateOne({
            collection: collectionConfig.slug,
            data: dataToUpdate,
            locale,
            req,
            where: { and: [{ id: { equals: id } }, { updatedAt: { equals: readUpdatedAt } }] },
          })

          if (!written) {
            throw new VersionClaimLost()
          }
          result = written
        }
      }

      // /////////////////////////////////////
      // Create version
      // /////////////////////////////////////

      if (collectionConfig.versions) {
        result = await saveVersion({
          id,
          autosave,
          claim,
          collection: collectionConfig,
          docWithLocales: result,
          draft: isSavingDraft,
          operation: 'update',
          payload,
          publishSpecificLocale,
          req,
          snapshot: snapshotToSave,
          unpublish: unpublishAllLocales,
        })
      }
    } catch (error) {
      // A claim made in a transaction the database refused is gone with it.
      if (claim && !isConfirmedAbort(error)) {
        await releaseVersionClaim({ claim, collection: collectionConfig, payload, req })
      }
      throw error
    }
  }

  onWritten?.()

  // /////////////////////////////////////
  // afterRead - Fields
  // /////////////////////////////////////

  result = await afterRead({
    collection: collectionConfig,
    context: req.context,
    depth,
    doc: result,
    draft: draftArg,
    fallbackLocale,
    global: null,
    locale,
    overrideAccess,
    populate,
    req,
    select,
    showHiddenFields,
  })

  // /////////////////////////////////////
  // afterRead - Collection
  // /////////////////////////////////////

  if (collectionConfig.hooks?.afterRead?.length) {
    for (const hook of collectionConfig.hooks.afterRead) {
      result =
        (await hook({
          collection: collectionConfig,
          context: req.context,
          doc: result,
          overrideAccess,
          req,
        })) || result
    }
  }

  // /////////////////////////////////////
  // afterChange - Fields
  // /////////////////////////////////////

  result = await afterChange({
    collection: collectionConfig,
    context: req.context,
    data,
    doc: result,
    global: null,
    operation: 'update',
    previousDoc: originalDoc,
    req,
  })

  // /////////////////////////////////////
  // afterChange - Collection
  // /////////////////////////////////////

  if (collectionConfig.hooks?.afterChange?.length) {
    for (const hook of collectionConfig.hooks.afterChange) {
      result =
        (await hook({
          collection: collectionConfig,
          context: req.context,
          data,
          doc: result,
          operation: 'update',
          overrideAccess,
          previousDoc: originalDoc,
          req,
        })) || result
    }
  }

  return result as TransformCollectionWithSelect<TSlug, TSelect>
}
