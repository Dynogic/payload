import type { CollectionAfterChangeHook, Payload, SanitizedCollectionConfig } from 'payload'

import path from 'path'
import { fileURLToPath } from 'url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { initPayloadInt } from '../__helpers/shared/initPayloadInt.js'
import { autosaveCollectionSlug, draftCollectionSlug, postCollectionSlug } from './slugs.js'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

let payload: Payload

/**
 * Fork #141: a draft save that changes nothing writes no version.
 *
 * Before #141 every draft save added a version row, so a published document saved as a draft with
 * the data it already held read as "published with unpublished changes" (a draft newer than the
 * published version), with nothing to publish. Publishes, unpublishes and any save that changes a
 * value still write.
 */
describe('Versions - a draft save that changes nothing writes no version (#141)', () => {
  beforeAll(async () => {
    process.env.SEED_IN_CONFIG_ONINIT = 'false'
    ;({ payload } = await initPayloadInt(dirname))
  })

  afterAll(async () => {
    await payload.destroy()
  })

  const config = (slug: string): SanitizedCollectionConfig => payload.collections[slug]!.config

  type VersionRow = {
    autosave?: boolean
    claimedAt?: null | string
    id: number | string
    latest?: boolean
    updatedAt: string
    version: { _status?: string; description?: string; updatedAt: string }
  }

  const versionsOf = async (slug: string, id: number | string): Promise<VersionRow[]> => {
    const { docs } = await payload.findVersions({
      collection: slug as typeof draftCollectionSlug,
      depth: 0,
      limit: 0,
      pagination: false,
      sort: '-updatedAt',
      where: { parent: { equals: id } },
    })
    return docs as unknown as VersionRow[]
  }

  const published = async (n: string) => {
    const doc = await payload.create({
      collection: draftCollectionSlug,
      data: {
        _status: 'published',
        blocksField: [{ blockType: 'block', text: `block ${n}` }],
        description: `description ${n}`,
        title: `noop ${n}`,
      },
    })
    return doc
  }

  it('a draft save of the data a published document holds writes no version', async () => {
    const doc = await published(`${Date.now()}-1`)
    const before = await versionsOf(draftCollectionSlug, doc.id)

    const result = await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { description: doc.description },
      draft: true,
    })

    const after = await versionsOf(draftCollectionSlug, doc.id)
    expect(after).toHaveLength(before.length)
    expect(after[0]!.id).toBe(before[0]!.id)
    expect(after[0]!.version._status).toBe('published')
    expect(after[0]!.updatedAt).toBe(before[0]!.updatedAt)
    // The claim was given back.
    expect(after[0]!.claimedAt ?? null).toBeNull()

    // The answer is the save's (its `_status` the draft's), stamped with the stored timestamps.
    expect(result._status).toBe('draft')
    expect(result.description).toBe(doc.description)
    expect(result.updatedAt).toBe(before[0]!.version.updatedAt)

    // The document still reads as published, with no draft over it.
    const latest = await payload.findByID({
      id: doc.id,
      collection: draftCollectionSlug,
      depth: 0,
      draft: true,
    })
    expect(latest._status).toBe('published')
  })

  it('a draft save of the whole document as read back writes no version (every field, every locale)', async () => {
    const doc = await published(`${Date.now()}-2`)
    const before = await versionsOf(draftCollectionSlug, doc.id)

    const read = await payload.findByID({
      id: doc.id,
      collection: draftCollectionSlug,
      depth: 0,
      draft: true,
    })
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...data } = read

    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { ...data, _status: 'draft' },
      draft: true,
    })

    expect(await versionsOf(draftCollectionSlug, doc.id)).toHaveLength(before.length)
  })

  it('a draft save that changes a value writes a version, and the same save again writes none', async () => {
    const doc = await published(`${Date.now()}-3`)
    const before = await versionsOf(draftCollectionSlug, doc.id)

    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { description: 'changed' },
      draft: true,
    })
    const changed = await versionsOf(draftCollectionSlug, doc.id)
    expect(changed).toHaveLength(before.length + 1)
    expect(changed[0]!.version._status).toBe('draft')
    expect(changed[0]!.version.description).toBe('changed')

    // The same value again, now over a draft that holds it.
    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { description: 'changed' },
      draft: true,
    })
    const again = await versionsOf(draftCollectionSlug, doc.id)
    expect(again).toHaveLength(changed.length)
    expect(again[0]!.updatedAt).toBe(changed[0]!.updatedAt)
  })

  it('a draft that puts back the published value over a draft writes a version (it differs from the latest)', async () => {
    const doc = await published(`${Date.now()}-4`)

    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { description: 'edited' },
      draft: true,
    })
    const edited = await versionsOf(draftCollectionSlug, doc.id)

    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { description: doc.description },
      draft: true,
    })
    const back = await versionsOf(draftCollectionSlug, doc.id)
    expect(back).toHaveLength(edited.length + 1)
    expect(back[0]!.version.description).toBe(doc.description)
  })

  it('a block row changed deep inside writes a version', async () => {
    const doc = await published(`${Date.now()}-5`)
    const before = await versionsOf(draftCollectionSlug, doc.id)

    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: {
        blocksField: [{ id: doc.blocksField![0]!.id, blockType: 'block', text: 'other text' }],
      },
      draft: true,
    })

    expect(await versionsOf(draftCollectionSlug, doc.id)).toHaveLength(before.length + 1)
  })

  it('a json value of empty objects saved over no value writes a version (an empty object in json is data)', async () => {
    const post = await payload.create({ collection: postCollectionSlug, data: {} })
    const doc = await payload.create({
      collection: autosaveCollectionSlug,
      data: {
        _status: 'published',
        array: [{ text: 'row' }],
        description: 'json',
        relationship: post.id,
        title: `json empty ${Date.now()}`,
      },
    })
    const before = await versionsOf(autosaveCollectionSlug, doc.id)

    await payload.update({
      id: doc.id,
      collection: autosaveCollectionSlug,
      data: { json: { overrides: {} } },
      draft: true,
    })
    const written = await versionsOf(autosaveCollectionSlug, doc.id)
    expect(written).toHaveLength(before.length + 1)

    const latest = await payload.findByID({
      id: doc.id,
      collection: autosaveCollectionSlug,
      depth: 0,
      draft: true,
    })
    expect(latest.json).toEqual({ overrides: {} })

    // The same value again: unchanged, nothing written.
    await payload.update({
      id: doc.id,
      collection: autosaveCollectionSlug,
      data: { json: { overrides: {} } },
      draft: true,
    })
    expect(await versionsOf(autosaveCollectionSlug, doc.id)).toHaveLength(written.length)
  })

  it('a publish of an unchanged draft still publishes', async () => {
    const doc = await payload.create({
      collection: draftCollectionSlug,
      data: { description: 'never published', title: `noop ${Date.now()}-6` },
      draft: true,
    })
    const before = await versionsOf(draftCollectionSlug, doc.id)
    expect(before[0]!.version._status).toBe('draft')

    const result = await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { _status: 'published' },
    })
    expect(result._status).toBe('published')

    const after = await versionsOf(draftCollectionSlug, doc.id)
    expect(after).toHaveLength(before.length + 1)
    expect(after[0]!.version._status).toBe('published')

    const main = await payload.db.findOne<{ _status?: string }>({
      collection: draftCollectionSlug,
      where: { id: { equals: doc.id } },
    })
    expect(main?._status).toBe('published')
  })

  it('a publish of an unchanged published document still writes (publishes are never skipped)', async () => {
    const doc = await published(`${Date.now()}-7`)
    const before = await versionsOf(draftCollectionSlug, doc.id)

    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { _status: 'published' },
    })

    expect(await versionsOf(draftCollectionSlug, doc.id)).toHaveLength(before.length + 1)
  })

  it('an unpublish of an unchanged published document still unpublishes', async () => {
    const doc = await published(`${Date.now()}-8`)

    await payload.update({
      id: doc.id,
      collection: draftCollectionSlug,
      data: { _status: 'draft' },
      unpublishAllLocales: true,
    })

    const main = await payload.db.findOne<{ _status?: string }>({
      collection: draftCollectionSlug,
      where: { id: { equals: doc.id } },
    })
    expect(main?._status).toBe('draft')
  })

  it('an autosave of unchanged data writes no version, over the published version or an autosaved one', async () => {
    const post = await payload.create({ collection: postCollectionSlug, data: {} })
    const doc = await payload.create({
      collection: autosaveCollectionSlug,
      data: {
        _status: 'published',
        array: [{ text: 'row' }],
        description: 'autosaved',
        json: { a: 1, nested: { b: [1, 2] } },
        relationship: post.id,
        title: `autosave noop ${Date.now()}`,
      },
    })
    const before = await versionsOf(autosaveCollectionSlug, doc.id)

    // Over the published version: nothing.
    await payload.update({
      id: doc.id,
      autosave: true,
      collection: autosaveCollectionSlug,
      data: { description: 'autosaved' },
      draft: true,
    })
    expect(await versionsOf(autosaveCollectionSlug, doc.id)).toHaveLength(before.length)

    // A change: one autosaved version.
    await payload.update({
      id: doc.id,
      autosave: true,
      collection: autosaveCollectionSlug,
      data: { description: 'typed' },
      draft: true,
    })
    const typed = await versionsOf(autosaveCollectionSlug, doc.id)
    expect(typed).toHaveLength(before.length + 1)
    expect(typed[0]!.autosave).toBe(true)

    // The same again over the autosaved version: not even its timestamps move.
    await payload.update({
      id: doc.id,
      autosave: true,
      collection: autosaveCollectionSlug,
      data: { description: 'typed' },
      draft: true,
    })
    const again = await versionsOf(autosaveCollectionSlug, doc.id)
    expect(again).toHaveLength(typed.length)
    expect(again[0]!.updatedAt).toBe(typed[0]!.updatedAt)
    expect(again[0]!.version.updatedAt).toBe(typed[0]!.version.updatedAt)

    // Another change still updates the autosaved version in place.
    await payload.update({
      id: doc.id,
      autosave: true,
      collection: autosaveCollectionSlug,
      data: { description: 'typed more' },
      draft: true,
    })
    const more = await versionsOf(autosaveCollectionSlug, doc.id)
    expect(more).toHaveLength(typed.length)
    expect(more[0]!.version.description).toBe('typed more')
  })

  it('a bulk draft update that changes nothing writes no version', async () => {
    const doc = await published(`${Date.now()}-9`)
    const before = await versionsOf(draftCollectionSlug, doc.id)

    await payload.update({
      collection: draftCollectionSlug,
      data: { description: doc.description },
      draft: true,
      where: { id: { equals: doc.id } },
    })

    expect(await versionsOf(draftCollectionSlug, doc.id)).toHaveLength(before.length)
  })

  it("a skipped write still runs the afterChange hooks, with the save's own document", async () => {
    const doc = await published(`${Date.now()}-10`)
    const seen: { previousStatus?: string; status?: string }[] = []
    const hook: CollectionAfterChangeHook = ({ doc: changed, previousDoc, req }) => {
      if (req.context?.watch) {
        seen.push({ previousStatus: previousDoc?._status, status: changed._status })
      }
      return changed
    }
    const hooks = config(draftCollectionSlug).hooks.afterChange
    hooks.push(hook)
    try {
      await payload.update({
        id: doc.id,
        collection: draftCollectionSlug,
        context: { watch: true },
        data: { description: doc.description },
        draft: true,
      })
    } finally {
      hooks.splice(hooks.indexOf(hook), 1)
    }
    expect(seen).toEqual([{ previousStatus: 'published', status: 'draft' }])
  })
})
