import type { SanitizedCollectionConfig } from '../collections/config/types.js'
import type { Payload } from '../index.js'
import type { JsonObject, PayloadRequest, Where } from '../types/index.js'

import { hasDraftsEnabled } from '../utilities/getVersionsConfig.js'
import { revOf } from './readVersionRev.js'

/**
 * Fork #133: an update of a drafts document is conditional on the version it read.
 *
 * An update reads the latest version, runs its hooks over it, then writes a new version. Before
 * #133 nothing checked, at the write, that the latest version was still the one it read, so a
 * save that landed in between (another request, a job) was written over and lost, silently.
 *
 * Now the write CLAIMS the version it read before writing anything: one conditional update of
 * that version's row (`latest` still set, its `version.updatedAt` still the one read, no live
 * claim on it), so of two writers that read the same version exactly one wins. The winner writes
 * its new version (which supersedes the claimed one); the loser gets `VersionClaimLost`, and the
 * operation re-runs on the fresh stored copy (`updateByID` / `update`).
 *
 * Fork #134: the claim also compares the row's revision (`rev`) with the one read. A write
 * outside Payload (a consumer's raw update of the row) may change the version's data without
 * moving its `updatedAt`; it bumps `rev` in the same atomic update instead, so the update that
 * read the row before it loses its claim and re-runs over the fresh copy. Such a writer also
 * waits out a live claim (its condition: the row is not the latest, or carries no live claim),
 * so it never lands between a claim and the write it guards.
 */

/** A claim older than this is stale: its writer died between its claim and its write. */
export const VersionClaimLeaseMs = 15_000

/** The internal signal: the version this update read is no longer the latest. Never answered. */
export class VersionClaimLost extends Error {
  constructor() {
    super('The version this update read was superseded before its write.')
    this.name = 'VersionClaimLost'
  }
}

export type VersionClaim = {
  claimedAt: string
  versionID: number | string
}

type LatestVersionRow = {
  claimedAt?: null | string
  id: number | string
  rev?: null | number
  updatedAt?: string
  version?: { updatedAt?: string }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const instant = (value: unknown): number =>
  typeof value === 'string' || value instanceof Date ? new Date(value).getTime() : Number.NaN

/**
 * Claims the latest version of document `id`, provided it is still the version the update read
 * (`readUpdatedAt`, the read copy's `updatedAt`) at the revision it read (`readRev`, #134; when
 * `undefined` the read recorded none, and the revision is held only from this look on).
 *
 * Answers the claim, or `null` when there is nothing to claim (no drafts, no timestamps, or the
 * document has no latest version yet: the write goes ahead unconditionally, as before #133).
 * Throws `VersionClaimLost` when a newer version was stored after the read. While another writer
 * holds a live claim on the version, it waits: that writer either supersedes it (→ lost) or
 * releases it (→ claimed here); a claim older than the lease is taken over.
 */
export async function claimLatestVersion({
  id,
  collection,
  payload,
  readRev,
  readUpdatedAt,
  req,
}: {
  collection: SanitizedCollectionConfig
  id: number | string
  payload: Payload
  readRev?: number
  readUpdatedAt: unknown
  req?: PayloadRequest
}): Promise<null | VersionClaim> {
  if (!hasDraftsEnabled(collection) || !collection.timestamps) {
    return null
  }

  const read = instant(readUpdatedAt)

  if (Number.isNaN(read)) {
    return null
  }

  let wait = 5

  for (;;) {
    const { docs } = await payload.db.findVersions<JsonObject>({
      collection: collection.slug,
      limit: 1,
      pagination: false,
      req,
      select: {
        claimedAt: true,
        latest: true,
        rev: true,
        updatedAt: true,
        version: { updatedAt: true },
      },
      sort: '-updatedAt',
      where: { and: [{ parent: { equals: id } }, { latest: { equals: true } }] },
    })

    const latest = docs[0] as LatestVersionRow | undefined

    if (!latest) {
      return null
    }

    if (instant(latest.version?.updatedAt) !== read) {
      throw new VersionClaimLost()
    }

    // #134: written after the read without a new timestamp (a raw write outside Payload).
    if (readRev !== undefined && revOf(latest) !== readRev) {
      throw new VersionClaimLost()
    }

    const held = latest.claimedAt ? instant(latest.claimedAt) : Number.NaN

    if (!Number.isNaN(held) && Date.now() - held < VersionClaimLeaseMs) {
      // Another writer is between its claim and its write: it supersedes this version (the next
      // look throws) or releases it (the next look claims it).
      await sleep(wait)
      wait = Math.min(wait * 2, 200)
      continue
    }

    const claimedAt = new Date(
      Math.max(Date.now(), Number.isNaN(held) ? 0 : held + 1),
    ).toISOString()

    const condition: Where = {
      and: [
        { id: { equals: latest.id } },
        { latest: { equals: true } },
        { 'version.updatedAt': { equals: latest.version!.updatedAt } },
        { claimedAt: latest.claimedAt ? { equals: latest.claimedAt } : { equals: null } },
        // #134: the revision as seen (absent stays absent: `null` matches a row without one).
        {
          rev: typeof latest.rev === 'number' ? { equals: latest.rev } : { equals: null },
        },
      ],
    }

    const won = await payload.db.updateVersion({
      id: latest.id,
      collection: collection.slug,
      req,
      returning: true,
      select: { latest: true },
      // `updatedAt: null`: a claim never moves the version's own timestamp (the adapters stamp
      // one on every write that does not say so).
      versionData: { claimedAt, updatedAt: null } as unknown as { version: JsonObject },
      where: condition,
    })

    if (!won) {
      // Another writer claimed it (or superseded it), or a raw write bumped its revision, first:
      // look again.
      continue
    }

    // Every timestamp this write stamps comes after the version it supersedes (the document's
    // and the version row's own: the adapter supersedes only older rows).
    const supersedes = Math.max(read, instant(latest.updatedAt) || 0)
    while (Date.now() <= supersedes) {
      await sleep(1)
    }

    return { claimedAt, versionID: latest.id }
  }
}

/**
 * Gives a claim back when the write it guarded failed: the version stays the latest, unclaimed.
 * Only this claim is released (a claim taken over after the lease is someone else's).
 */
export async function releaseVersionClaim({
  claim,
  collection,
  payload,
  req,
}: {
  claim: VersionClaim
  collection: SanitizedCollectionConfig
  payload: Payload
  req?: PayloadRequest
}): Promise<void> {
  try {
    await payload.db.updateVersion({
      id: claim.versionID,
      collection: collection.slug,
      req,
      returning: false,
      versionData: { claimedAt: null, updatedAt: null } as unknown as { version: JsonObject },
      where: {
        and: [{ id: { equals: claim.versionID } }, { claimedAt: { equals: claim.claimedAt } }],
      },
    })
  } catch (err) {
    // The lease frees it anyway.
    payload.logger.warn({ err, msg: 'Failed to release a version claim.' })
  }
}
