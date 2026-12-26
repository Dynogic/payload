import type { CollectionBeforeChangeHook, Payload, SanitizedCollectionConfig } from 'payload'

import path from 'path'
import { VersionConflict } from 'payload'
import { fileURLToPath } from 'url'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { initPayloadInt } from '../__helpers/shared/initPayloadInt.js'
import { autosaveCollectionSlug, draftCollectionSlug } from './slugs.js'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

let payload: Payload

/**
 * Fork #133: an update of a drafts document is conditional on the version it read.
 *
 * Writer A reads the latest version and runs its hooks; writer B saves the same document INSIDE
 * A's hooks (after A's read, before A's write: the window a busy server stretches). Before #133
 * A's write was stored over B's version and B's change was lost (A's omitted fields fall back to
 * the copy it read). Now A's write finds its read version superseded, and A runs again over B's.
 *
 * The concurrent writer is a beforeChange hook (after the read, before the claim) that saves the
 * document through its own Local API call, armed for one run unless the test says otherwise.
 */
describe('Versions - an update is conditional on the version it read (#133)', () => {
  let hookRuns: Record<string, number>
  let removeHooks: (() => void)[]
  let hasTransactions = false

  beforeAll(async () => {
    process.env.SEED_IN_CONFIG_ONINIT = 'false'
    ;({ payload } = await initPayloadInt(dirname))
    const transactionID = await payload.db.beginTransaction()
    if (transactionID) {
      hasTransactions = payload.db.name === 'mongoose'
      await payload.db.rollbackTransaction(transactionID)
    }
  })

  afterAll(async () => {
    await payload.destroy()
  })

  beforeEach(() => {
    hookRuns = {}
    removeHooks = []
  })

  const config = (slug: string): SanitizedCollectionConfig => payload.collections[slug]!.config

  /**
   * Runs `meanwhile` inside the first `times` runs of the beforeChange hooks of every update whose
   * context carries `marker`.
   */
  const landInside = (
    slug: string,
    marker: string,
    meanwhile: (run: number) => Promise<void>,
    times = 1,
  ) => {
    const hook: CollectionBeforeChangeHook = async ({ data, req }) => {
      if (req.context?.[marker]) {
        hookRuns[marker] = (hookRuns[marker] ?? 0) + 1
        if (hookRuns[marker] <= times) {
          await meanwhile(hookRuns[marker])
        }
      }
      return data
    }
    const hooks = config(slug).hooks.beforeChange
    hooks.push(hook)
    removeHooks.push(() => hooks.splice(hooks.indexOf(hook), 1))
  }

  const cleanup = () => {
    for (const remove of removeHooks.splice(0)) {
      remove()
    }
  }

  const latestVersion = async (slug: string, id: number | string) => {
    const { docs } = await payload.findVersions({
      collection: slug as typeof draftCollectionSlug,
      depth: 0,
      limit: 1,
      sort: '-updatedAt',
      where: { and: [{ parent: { equals: id } }, { latest: { equals: true } }] },
    })
    return docs[0] as unknown as { claimedAt?: null | string; id: number | string }
  }

  const createDraft = (n: string) =>
    payload.create({
      collection: draftCollectionSlug,
      data: { description: `description ${n}`, title: `race ${n}` },
      draft: true,
    })

  it('a save landing inside a draft save survives it, and the draft save lands too', async () => {
    const doc = await createDraft(`${Date.now()}-1`)
    try {
      landInside(draftCollectionSlug, 'writerA', async () => {
        await payload.update({
          id: doc.id,
          collection: draftCollectionSlug,
          data: { blocksField: [{ blockType: 'block', text: 'added by B' }] },
          draft: true,
        })
      })

      const result = await payload.update({
        id: doc.id,
        collection: draftCollectionSlug,
        context: { writerA: true },
        data: { description: 'written by A' },
        draft: true,
      })

      // Both changes: without #133, A's write put B's block back (it was stored over B's version).
      expect(result.blocksField?.[0]?.text).toBe('added by B')
      expect(result.description).toBe('written by A')
      // A ran twice: the first write found its read version superseded by B's.
      expect(hookRuns.writerA).toBe(2)

      const stored = await payload.findByID({
        id: doc.id,
        collection: draftCollectionSlug,
        depth: 0,
        draft: true,
      })
      expect(stored.description).toBe('written by A')
      expect(stored.blocksField?.[0]?.text).toBe('added by B')

      const latest = await latestVersion(draftCollectionSlug, doc.id)
      expect(latest.claimedAt ?? null).toBeNull()
    } finally {
      cleanup()
    }
  })

  it('a save with no save inside it runs once and stores no claim', async () => {
    const doc = await createDraft(`${Date.now()}-2`)
    try {
      landInside(draftCollectionSlug, 'alone', async () => {}, 0)

      await payload.update({
        id: doc.id,
        collection: draftCollectionSlug,
        context: { alone: true },
        data: { description: 'alone' },
        draft: true,
      })

      expect(hookRuns.alone).toBe(1)
      const latest = await latestVersion(draftCollectionSlug, doc.id)
      expect(latest.claimedAt ?? null).toBeNull()
    } finally {
      cleanup()
    }
  })

  it('a publish with a draft save landing inside it publishes both', async () => {
    const doc = await createDraft(`${Date.now()}-3`)
    try {
      landInside(draftCollectionSlug, 'publisher', async () => {
        await payload.update({
          id: doc.id,
          collection: draftCollectionSlug,
          data: { blocksField: [{ blockType: 'block', text: 'drafted meanwhile' }] },
          draft: true,
        })
      })

      await payload.update({
        id: doc.id,
        collection: draftCollectionSlug,
        context: { publisher: true },
        data: { _status: 'published', description: 'published by A' },
      })

      const published = await payload.findByID({
        id: doc.id,
        collection: draftCollectionSlug,
        depth: 0,
      })
      expect(published._status).toBe('published')
      expect(published.description).toBe('published by A')
      expect(published.blocksField?.[0]?.text).toBe('drafted meanwhile')

      const draft = await payload.findByID({
        id: doc.id,
        collection: draftCollectionSlug,
        depth: 0,
        draft: true,
      })
      expect(draft.blocksField?.[0]?.text).toBe('drafted meanwhile')
      expect(hookRuns.publisher).toBe(2)
    } finally {
      cleanup()
    }
  })

  it('an autosave over an autosaved version (written in place) with a save landing inside keeps both', async () => {
    const doc = await payload.create({
      collection: autosaveCollectionSlug,
      data: { description: 'start', title: `autosave race ${Date.now()}` },
      draft: true,
    })
    try {
      // The latest version is an autosave: the next autosaves update it in place.
      await payload.update({
        id: doc.id,
        autosave: true,
        collection: autosaveCollectionSlug,
        data: { description: 'autosaved once' },
        draft: true,
      })

      landInside(autosaveCollectionSlug, 'autosaver', async () => {
        await payload.update({
          id: doc.id,
          autosave: true,
          collection: autosaveCollectionSlug,
          data: { json: { by: 'B' } },
          draft: true,
        })
      })

      await payload.update({
        id: doc.id,
        autosave: true,
        collection: autosaveCollectionSlug,
        context: { autosaver: true },
        data: { description: 'autosaved by A' },
        draft: true,
      })

      const stored = await payload.findByID({
        id: doc.id,
        collection: autosaveCollectionSlug,
        depth: 0,
        draft: true,
      })
      expect(stored.description).toBe('autosaved by A')
      expect(stored.json).toEqual({ by: 'B' })
      expect(hookRuns.autosaver).toBe(2)

      const latest = await latestVersion(autosaveCollectionSlug, doc.id)
      expect(latest.claimedAt ?? null).toBeNull()
    } finally {
      cleanup()
    }
  })

  it('a bulk draft update re-reads and re-runs a document whose version was superseded', async () => {
    const doc = await createDraft(`${Date.now()}-5`)
    try {
      landInside(draftCollectionSlug, 'bulk', async () => {
        await payload.update({
          id: doc.id,
          collection: draftCollectionSlug,
          data: { blocksField: [{ blockType: 'block', text: 'added during bulk' }] },
          draft: true,
        })
      })

      const result = await payload.update({
        collection: draftCollectionSlug,
        context: { bulk: true },
        data: { description: 'bulk description' },
        draft: true,
        where: { id: { equals: doc.id } },
      })

      expect(result.errors).toEqual([])

      const stored = await payload.findByID({
        id: doc.id,
        collection: draftCollectionSlug,
        depth: 0,
        draft: true,
      })
      expect(stored.description).toBe('bulk description')
      expect(stored.blocksField?.[0]?.text).toBe('added during bulk')
      expect(hookRuns.bulk).toBe(2)
    } finally {
      cleanup()
    }
  })

  it('every attempt superseded: VersionConflict (409) after 5 seconds of runs, nothing of it written', async () => {
    const doc = await createDraft(`${Date.now()}-6`)
    try {
      landInside(
        draftCollectionSlug,
        'contended',
        async (run) => {
          await payload.update({
            id: doc.id,
            collection: draftCollectionSlug,
            data: { blocksField: [{ blockType: 'block', text: `B ${run}` }] },
            draft: true,
          })
        },
        Infinity,
      )

      const error = await payload
        .update({
          id: doc.id,
          collection: draftCollectionSlug,
          context: { contended: true },
          data: { description: 'never written' },
          draft: true,
        })
        .then(
          () => null,
          (err: unknown) => err,
        )

      expect(error).toBeInstanceOf(VersionConflict)
      expect((error as VersionConflict).status).toBe(409)
      // #144: run again for 5 seconds, not a fixed number of times.
      expect(hookRuns.contended).toBeGreaterThan(4)

      const stored = await payload.findByID({
        id: doc.id,
        collection: draftCollectionSlug,
        depth: 0,
        draft: true,
      })
      expect(stored.description).toBe(doc.description)
      expect(stored.blocksField?.[0]?.text).toBe(`B ${hookRuns.contended}`)
    } finally {
      cleanup()
    }
  })

  it('a re-run starts from the req.context the update started with', async () => {
    const doc = await createDraft(`${Date.now()}-7`)
    const seen: unknown[] = []
    try {
      const hook: CollectionBeforeChangeHook = ({ data, req }) => {
        if (req.context?.contextProbe) {
          seen.push(req.context.addedByHook)
          req.context.addedByHook = 'set during a run'
          req.context.contextProbe = 'changed during a run'
        }
        return data
      }
      const hooks = config(draftCollectionSlug).hooks.beforeChange
      hooks.unshift(hook)
      removeHooks.push(() => hooks.splice(hooks.indexOf(hook), 1))

      landInside(draftCollectionSlug, 'contextProbe', async () => {
        await payload.update({
          id: doc.id,
          collection: draftCollectionSlug,
          data: { description: 'B' },
          draft: true,
        })
      })

      await payload.update({
        id: doc.id,
        collection: draftCollectionSlug,
        context: { contextProbe: true },
        data: { radio: 'test' },
        draft: true,
      })

      expect(seen).toEqual([undefined, undefined])
    } finally {
      cleanup()
    }
  })

  it("waits out another writer's live claim, and takes over a stale one", async () => {
    const doc = await createDraft(`${Date.now()}-8`)
    const setClaim = (id: number | string, claimedAt: null | string) =>
      payload.db.updateVersion({
        id,
        collection: draftCollectionSlug,
        returning: false,
        versionData: { claimedAt, updatedAt: null } as unknown as {
          version: Record<string, unknown>
        },
      })

    // A live claim, released 300 ms later (its writer's write failed).
    const live = await latestVersion(draftCollectionSlug, doc.id)
    await setClaim(live.id, new Date().toISOString())
    setTimeout(() => {
      void setClaim(live.id, null)
    }, 300)

    const startedAt = Date.now()
    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { description: 'after the live claim' },
      draft: true,
    })
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(250)

    // A stale claim (its writer died between its claim and its write): taken over at once.
    const stale = await latestVersion(draftCollectionSlug, doc.id)
    await setClaim(stale.id, new Date(Date.now() - 60_000).toISOString())

    const staleStartedAt = Date.now()
    const result = await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { description: 'after the stale claim' },
      draft: true,
    })
    expect(Date.now() - staleStartedAt).toBeLessThan(5_000)
    expect(result.description).toBe('after the stale claim')
  })

  it('a write that fails after its claim gives the claim back', async () => {
    const doc = await createDraft(`${Date.now()}-9`)
    const createVersion = payload.db.createVersion
    payload.db.createVersion = () => Promise.reject(new Error('the version write failed'))
    try {
      await expect(
        payload.update({
          id: doc.id,
          collection: draftCollectionSlug,
          data: { description: 'fails' },
          draft: true,
        }),
      ).rejects.toThrow('the version write failed')
    } finally {
      payload.db.createVersion = createVersion
    }

    const latest = await latestVersion(draftCollectionSlug, doc.id)
    expect(latest.claimedAt ?? null).toBeNull()

    const startedAt = Date.now()
    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { description: 'next save' },
      draft: true,
    })
    expect(Date.now() - startedAt).toBeLessThan(5_000)
  })

  /**
   * Fork #134: a write outside Payload (a consumer's raw update of the latest version row) that
   * keeps every timestamp. It bumps the row's revision (`rev`) when `bump` is set, the contract a
   * raw writer keeps; `version.updatedAt` and the row's `updatedAt` stay as they were.
   */
  const rawWrite = async (
    slug: string,
    id: number | string,
    change: Record<string, unknown>,
    { bump }: { bump: boolean },
  ) => {
    const { docs } = await payload.db.findVersions<Record<string, unknown>>({
      collection: slug,
      limit: 1,
      pagination: false,
      sort: '-updatedAt',
      where: { and: [{ parent: { equals: id } }, { latest: { equals: true } }] },
    })
    const row = docs[0] as unknown as {
      id: number | string
      rev?: null | number
      version: Record<string, unknown>
    }
    await payload.db.updateVersion({
      id: row.id,
      collection: slug,
      versionData: {
        ...(bump ? { rev: (row.rev ?? 0) + 1 } : {}),
        updatedAt: null,
        version: { ...row.version, ...change },
      } as unknown as { version: Record<string, unknown> },
    })
  }

  const latestRev = async (slug: string, id: number | string) => {
    const { docs } = await payload.db.findVersions<Record<string, unknown>>({
      collection: slug,
      limit: 1,
      pagination: false,
      sort: '-updatedAt',
      where: { and: [{ parent: { equals: id } }, { latest: { equals: true } }] },
    })
    const row = docs[0] as unknown as { rev?: null | number; updatedAt: string; version: any }
    return { rev: row.rev ?? 0, updatedAt: row.updatedAt, versionUpdatedAt: row.version.updatedAt }
  }

  it('#134: a raw write that bumps the revision, landing inside a draft save, survives it', async () => {
    const doc = await createDraft(`${Date.now()}-10`)
    try {
      landInside(draftCollectionSlug, 'rawInside', async () => {
        await rawWrite(draftCollectionSlug, doc.id, { description: 'written raw' }, { bump: true })
      })

      const result = await payload.update({
        id: doc.id,
        collection: draftCollectionSlug,
        context: { rawInside: true },
        data: { radio: 'test' },
        draft: true,
      })

      // Both: without the revision in the claim, A claimed the row the raw write changed (its
      // timestamps unmoved) and wrote A's read description back over it.
      expect(result.description).toBe('written raw')
      expect(result.radio).toBe('test')
      expect(hookRuns.rawInside).toBe(2)

      const stored = await payload.findByID({
        id: doc.id,
        collection: draftCollectionSlug,
        depth: 0,
        draft: true,
      })
      expect(stored.description).toBe('written raw')
      expect(stored.radio).toBe('test')
    } finally {
      cleanup()
    }
  })

  it('#134: without transactions, a raw write that does NOT bump the revision is not seen (the raw writer contract)', async () => {
    const doc = await createDraft(`${Date.now()}-11`)
    try {
      landInside(draftCollectionSlug, 'rawNoBump', async () => {
        await rawWrite(draftCollectionSlug, doc.id, { description: 'written raw' }, { bump: false })
      })

      const result = await payload.update({
        id: doc.id,
        collection: draftCollectionSlug,
        context: { rawNoBump: true },
        data: { radio: 'test' },
        draft: true,
      })

      // The timestamps did not move and neither did the revision: A's claim held, and A's read
      // description was written back. A raw writer must bump `rev`.
      // With transactions (#144) the database itself refuses A's write over the row, and A runs
      // again over the raw write.
      expect(hookRuns.rawNoBump).toBe(hasTransactions ? 2 : 1)
      expect(result.description === 'written raw').toBe(hasTransactions)
    } finally {
      cleanup()
    }
  })

  it('#134: a raw write inside a bulk draft update survives it (the bulk read carries the revision)', async () => {
    const doc = await createDraft(`${Date.now()}-12`)
    try {
      landInside(draftCollectionSlug, 'rawBulk', async () => {
        await rawWrite(
          draftCollectionSlug,
          doc.id,
          { description: 'written raw in bulk' },
          { bump: true },
        )
      })

      const result = await payload.update({
        collection: draftCollectionSlug,
        context: { rawBulk: true },
        data: { radio: 'test' },
        draft: true,
        where: { id: { equals: doc.id } },
      })

      expect(result.errors).toEqual([])
      expect(hookRuns.rawBulk).toBe(2)

      const stored = await payload.findByID({
        id: doc.id,
        collection: draftCollectionSlug,
        depth: 0,
        draft: true,
      })
      expect(stored.description).toBe('written raw in bulk')
      expect(stored.radio).toBe('test')
    } finally {
      cleanup()
    }
  })

  it('#134: a raw write inside an autosave written in place survives it, and the in-place write bumps the revision', async () => {
    const doc = await payload.create({
      collection: autosaveCollectionSlug,
      data: { description: 'start', title: `autosave raw ${Date.now()}` },
      draft: true,
    })
    try {
      await payload.update({
        id: doc.id,
        autosave: true,
        collection: autosaveCollectionSlug,
        data: { description: 'autosaved once' },
        draft: true,
      })
      const before = await latestRev(autosaveCollectionSlug, doc.id)

      landInside(autosaveCollectionSlug, 'rawAutosave', async () => {
        await rawWrite(autosaveCollectionSlug, doc.id, { json: { by: 'raw' } }, { bump: true })
      })

      await payload.update({
        id: doc.id,
        autosave: true,
        collection: autosaveCollectionSlug,
        context: { rawAutosave: true },
        data: { description: 'autosaved by A' },
        draft: true,
      })

      const stored = await payload.findByID({
        id: doc.id,
        collection: autosaveCollectionSlug,
        depth: 0,
        draft: true,
      })
      expect(stored.description).toBe('autosaved by A')
      expect(stored.json).toEqual({ by: 'raw' })
      expect(hookRuns.rawAutosave).toBe(2)

      // The raw write (+1) and A's in-place write (+1), on the same row.
      const after = await latestRev(autosaveCollectionSlug, doc.id)
      expect(after.rev).toBe(before.rev + 2)
    } finally {
      cleanup()
    }
  })
})
