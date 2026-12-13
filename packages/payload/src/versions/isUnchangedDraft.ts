/**
 * Fork #141: a draft save that changes nothing writes no version.
 *
 * Every draft save (a Save draft, an autosave, a Local API `update` with `draft: true`) wrote a new
 * version row, even when the data it carried was the data already stored. A consumer reads a draft
 * version newer than the published one as "the document has unpublished changes", so a merchant who
 * only opened a published document (a form whose normalisation sends the same values back) left it
 * reading as edited, with nothing to publish.
 *
 * `isUnchangedDraft` is the equality the update applies, after its claim (#133) has confirmed that
 * `stored` IS the latest version row's data at the revision read: the version data the save would
 * write (`incoming`) against it.
 *
 * - **Bookkeeping is not data.** The top-level `id`, `_id`, `createdAt` and `updatedAt` are left
 *   out: the save stamps its own `updatedAt`, and the others are the document's identity.
 * - **A draft over the published version is the published version.** The top-level `_status` is
 *   left out only when the save's is the string `'draft'` and the stored one is `'draft'` or
 *   `'published'`: a draft equal to the published version has nothing to publish, so it is not
 *   written. A localized `_status` (an object per locale) must be equal.
 * - **Everything else is compared by value, strictly.** Key order is ignored (a container's keys
 *   come back in any order); a key holding `undefined` is a missing key (neither is stored); `null`
 *   is a value (it is stored, and a missing key is not `null`); a `Date` equals the ISO string of
 *   the same instant (the adapter answers strings); an ObjectId equals its hex string. Array order
 *   counts. Any doubt answers "changed", and the save writes, as before.
 * - **An empty CONTAINER is a missing one; an empty VALUE is a value.** The comparison walks the
 *   collection's fields. Where the schema owns the shape (the document, a group, a named tab, an
 *   array or block row, a localized field's map of locales), an empty object, or one holding only
 *   empty objects, is a missing key: a group with no value has no storage in SQLite, which reads a
 *   block's empty localized group back as `{}`. Inside a `json` or `richText` value the shape is
 *   the data's own, stored as written: `{ overrides: {} }` is not a missing value, so a save that
 *   writes it over nothing writes (fixed: the rule first applied everywhere, and skipped a draft
 *   save whose only change was a json value of empty objects). A key no field names (or whose
 *   block is not found) is compared by the container rule, as before.
 */

import type { FlattenedBlock, FlattenedField } from '../fields/config/types.js'

type Unknown = unknown

/** What the walk needs to find a field's sub-fields: global blocks by slug, and whether a localized field is a map of locales. */
export type UnchangedDraftSchema = {
  /** `payload.blocks`: a `blockReferences` slug (and a global block) resolves here. */
  blocks?: Record<string, FlattenedBlock | undefined>
  /** The collection's `flattenedFields`. Without them the whole document is compared by the container rule. */
  fields?: FlattenedField[]
  /** `config.localization` is on: a localized field's stored value is a map of locales. */
  localized?: boolean
}

const isPlainObject = (value: Unknown): value is Record<string, Unknown> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  !isObjectID(value)

const isObjectID = (value: Unknown): value is { toHexString: () => string } =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { toHexString?: unknown }).toHexString === 'function'

/** A scalar stand-in for the values the adapter answers as strings. */
const scalarOf = (value: Unknown): Unknown => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? value : value.toISOString()
  }
  if (isObjectID(value)) {
    return value.toHexString()
  }
  return value
}

/** No value at all: `undefined`, or (`emptyIsAbsent`) an object whose every key holds no value (`{}`, `{ a: {} }`). */
const isAbsent = (value: Unknown, emptyIsAbsent: boolean): boolean =>
  value === undefined ||
  (emptyIsAbsent &&
    isPlainObject(value) &&
    Object.values(value).every((inner) => isAbsent(inner, true)))

/**
 * Deep, key-order-blind equality of two stored values (see the module doc for the rules).
 * `emptyIsAbsent` is the container rule (an empty object is a missing key); off, an empty object
 * is a value, as inside a `json` or `richText` field.
 */
export const sameStoredValue = (a: Unknown, b: Unknown, emptyIsAbsent = true): boolean => {
  const left = scalarOf(a)
  const right = scalarOf(b)

  if (left === right) {
    return true
  }
  if (isAbsent(left, emptyIsAbsent) && isAbsent(right, emptyIsAbsent)) {
    return true
  }
  if (typeof left === 'number' && typeof right === 'number') {
    return Number.isNaN(left) && Number.isNaN(right)
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false
    }
    for (let index = 0; index < left.length; index++) {
      if (!sameStoredValue(left[index], right[index], emptyIsAbsent)) {
        return false
      }
    }
    return true
  }
  if (isPlainObject(left) && isPlainObject(right)) {
    const keys = new Set([...Object.keys(left), ...Object.keys(right)])
    for (const key of keys) {
      // A key holding `undefined` (or, by the container rule, an empty object) is a missing key.
      if (!sameStoredValue(left[key], right[key], emptyIsAbsent)) {
        return false
      }
    }
    return true
  }
  return false
}

/** A container's object: a plain object, or `undefined` read as an empty one (the container rule). */
const containerOf = (value: Unknown): null | Record<string, Unknown> =>
  value === undefined ? {} : isPlainObject(value) ? value : null

/** Two containers (the document, a group, a tab, a row) compared field by field. */
const sameFields = ({
  fields,
  left,
  right,
  schema,
  skip,
  withinLocale,
}: {
  fields: FlattenedField[] | undefined
  left: Record<string, Unknown>
  right: Record<string, Unknown>
  schema: UnchangedDraftSchema
  skip?: ReadonlySet<string>
  withinLocale: boolean
}): boolean => {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  for (const key of keys) {
    if (skip?.has(key)) {
      continue
    }
    const field = fields?.find((candidate) => 'name' in candidate && candidate.name === key)
    if (!sameFieldValue({ field, left: left[key], right: right[key], schema, withinLocale })) {
      return false
    }
  }
  return true
}

/** One field's stored value: a localized field's map of locales first, then its type's rule. */
const sameFieldValue = ({
  field,
  left,
  right,
  schema,
  withinLocale,
}: {
  field: FlattenedField | undefined
  left: Unknown
  right: Unknown
  schema: UnchangedDraftSchema
  withinLocale: boolean
}): boolean => {
  if (!field) {
    return sameStoredValue(left, right)
  }
  if (schema.localized && !withinLocale && 'localized' in field && field.localized) {
    // The map of locales is the schema's container; each locale's value is the field's.
    const leftLocales = containerOf(left)
    const rightLocales = containerOf(right)
    if (!leftLocales || !rightLocales) {
      return sameStoredValue(left, right)
    }
    const locales = new Set([...Object.keys(leftLocales), ...Object.keys(rightLocales)])
    for (const locale of locales) {
      if (
        !sameFieldValue({
          field,
          left: leftLocales[locale],
          right: rightLocales[locale],
          schema,
          withinLocale: true,
        })
      ) {
        return false
      }
    }
    return true
  }

  switch (field.type) {
    case 'array':
    case 'blocks': {
      if (!Array.isArray(left) || !Array.isArray(right)) {
        return sameStoredValue(left, right)
      }
      if (left.length !== right.length) {
        return false
      }
      for (let index = 0; index < left.length; index++) {
        const leftRow = left[index]
        const rightRow = right[index]
        if (!isPlainObject(leftRow) || !isPlainObject(rightRow)) {
          if (!sameStoredValue(leftRow, rightRow)) {
            return false
          }
          continue
        }
        const rowFields =
          field.type === 'array'
            ? field.flattenedFields
            : blockOf(field, leftRow.blockType, schema)?.flattenedFields
        if (
          leftRow.blockType !== rightRow.blockType ||
          !sameFields({ fields: rowFields, left: leftRow, right: rightRow, schema, withinLocale })
        ) {
          return false
        }
      }
      return true
    }
    case 'group':
    case 'tab': {
      const leftGroup = containerOf(left)
      const rightGroup = containerOf(right)
      if (!leftGroup || !rightGroup) {
        return sameStoredValue(left, right)
      }
      return sameFields({
        fields: field.flattenedFields,
        left: leftGroup,
        right: rightGroup,
        schema,
        withinLocale,
      })
    }
    case 'json':
    case 'richText':
      // The value's shape is its own: an empty object in it is stored, so it is a value.
      return sameStoredValue(left, right, false)
    default:
      return sameStoredValue(left, right)
  }
}

/** A block row's block: a global block by its slug first (as the field hooks find it), then the field's own. */
const blockOf = (
  field: Extract<FlattenedField, { type: 'blocks' }>,
  blockType: Unknown,
  schema: UnchangedDraftSchema,
): FlattenedBlock | undefined => {
  if (typeof blockType !== 'string') {
    return undefined
  }
  return (
    schema.blocks?.[blockType] ??
    ((field.blockReferences ?? field.blocks).find(
      (block) => typeof block !== 'string' && block.slug === blockType,
    ) as FlattenedBlock | undefined)
  )
}

/** The top-level keys that are the document's bookkeeping, never its data. */
const BookkeepingKeys: ReadonlySet<string> = new Set(['_id', 'createdAt', 'id', 'updatedAt'])

const BookkeepingAndStatusKeys: ReadonlySet<string> = new Set(['_status', ...BookkeepingKeys])

/**
 * Whether a draft save's version data (`incoming`) is the stored latest version's data (`stored`),
 * so writing it would change nothing but its timestamps (or, over the published version, its
 * `_status`).
 */
export const isUnchangedDraft = ({
  incoming,
  schema = {},
  stored,
}: {
  incoming: Record<string, Unknown>
  /** The collection's fields (and global blocks, localization): where an empty object is a value. */
  schema?: UnchangedDraftSchema
  stored: Record<string, Unknown>
}): boolean => {
  const draftOverStoredStatus =
    incoming._status === 'draft' && (stored._status === 'draft' || stored._status === 'published')

  return sameFields({
    fields: schema.fields,
    left: incoming,
    right: stored,
    schema,
    skip: draftOverStoredStatus ? BookkeepingAndStatusKeys : BookkeepingKeys,
    withinLocale: false,
  })
}
