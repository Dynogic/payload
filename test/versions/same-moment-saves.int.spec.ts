import type { CollectionBeforeChangeHook, CollectionSlug, Payload, PayloadRequest } from 'payload'

import path from 'path'
import { createLocalReq, VersionConflict } from 'payload'
import { fileURLToPath } from 'url'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { initPayloadInt } from '../__helpers/shared/initPayloadInt.js'
import {
  draftCollectionSlug,
  mediaCollectionSlug,
  textCollectionSlug,
  versionCollectionSlug,
} from './slugs.js'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

let payload: Payload
/** Whether the database runs a save in a transaction (a MongoDB replica set). */
let hasTransactions = false

/**
 * Fork #144: two saves of one document at the same moment both stay, whatever the collection.
 *
 * With transactions the database refuses the second writer; without them the write of a document
 * without drafts is held to the `updatedAt` that was read. In both cases the save runs again from
 * its read. Another writer is put inside a save with a hook (after its read, before its write).
 */
describe('Versions - two saves at the same moment (#144)', () => {
  const removeHooks: (() => void)[] = []
  let count = 0

  beforeAll(async () => {
    process.env.SEED_IN_CONFIG_ONINIT = 'false'
    ;({ payload } = await initPayloadInt(dirname))
    const id = await payload.db.beginTransaction()
    hasTransactions = Boolean(id) && payload.db.name === 'mongoose'
    if (id) {
      await payload.db.rollbackTransaction(id)
    }
  })

  afterAll(async () => {
    await payload.destroy()
  })

  afterEach(() => {
    for (const remove of removeHooks.splice(0)) {
      remove()
    }
  })

  const mount = (slug: string, kind: 'afterChange' | 'beforeChange', hook: any) => {
    const hooks = payload.collections[slug as CollectionSlug].config.hooks[kind] as unknown[]
    hooks.push(hook)
    removeHooks.push(() => hooks.splice(hooks.indexOf(hook), 1))
  }

  /** Runs `meanwhile` inside the first `times` runs of the saves marked with `context.first`. */
  const landInside = (
    slug: string,
    meanwhile: (run: number, req: PayloadRequest) => Promise<unknown>,
    {
      kind = 'beforeChange',
      times = 1,
    }: { kind?: 'afterChange' | 'beforeChange'; times?: number } = {},
  ) => {
    const seen = { runs: 0 }
    const hook = async ({
      data,
      doc,
      req,
    }: { doc?: unknown } & Pick<Parameters<CollectionBeforeChangeHook>[0], 'data' | 'req'>) => {
      if (req.context.first) {
        seen.runs++
        if (seen.runs <= times) {
          await meanwhile(seen.runs, req)
        }
      }
      return kind === 'afterChange' ? doc : data
    }
    mount(slug, kind, hook)
    return seen
  }

  const createPost = () =>
    payload.create({
      collection: versionCollectionSlug,
      data: { description: 'stored', title: `stored ${Date.now()} ${count++}` },
    })

  const readPost = (id: number | string) =>
    payload.findByID({ id, collection: versionCollectionSlug, depth: 0 })

  const describePost = (id: number | string, description: string) =>
    payload.update({ id, collection: versionCollectionSlug, data: { description } })

  const errorOf = (work: Promise<unknown>) =>
    work.then(
      () => null,
      (error: unknown) => error as { code?: number } & Error,
    )

  it('without drafts: a save landing inside another stays, and the other lands too', async () => {
    const post = await createPost()
    const seen = landInside(versionCollectionSlug, () => describePost(post.id, 'by B'))
    const title = `by A ${post.id}`

    const result = await payload.update({
      id: post.id,
      collection: versionCollectionSlug,
      context: { first: true },
      data: { title },
    })

    expect(result).toMatchObject({ description: 'by B', title })
    expect(await readPost(post.id)).toMatchObject({ description: 'by B', title })
    expect(seen.runs).toBe(2)
  })

  it('a save with nobody beside it runs once', async () => {
    const post = await createPost()
    const seen = landInside(versionCollectionSlug, () => Promise.resolve())
    await payload.update({
      id: post.id,
      collection: versionCollectionSlug,
      context: { first: true },
      data: { description: 'alone' },
    })
    expect(seen.runs).toBe(1)
  })

  it.each([versionCollectionSlug, draftCollectionSlug] as const)(
    'two saves of %s sent together, ten times: both stay, no error',
    async (collection) => {
      for (let round = 0; round < 10; round++) {
        const doc = await payload.create({
          collection,
          data: { description: 'stored', title: `pair ${Date.now()} ${count++}` },
        })
        const title = `new ${doc.id} ${round}`
        await Promise.all([
          payload.update({ id: doc.id, collection, data: { title }, draft: true }),
          payload.update({ id: doc.id, collection, data: { description: 'new' }, draft: true }),
        ])
        const stored = await payload.findByID({ id: doc.id, collection, depth: 0, draft: true })
        expect(stored).toMatchObject({ description: 'new', title })
      }
    },
  )

  it('what a lost run wrote through the request is gone, whatever made it run again', async () => {
    if (!hasTransactions) {
      return
    }
    for (const collection of [versionCollectionSlug, draftCollectionSlug] as const) {
      const doc = await payload.create({
        collection,
        data: { description: 'stored', title: `trace ${Date.now()} ${count++}` },
      })
      const text = `written by a hook ${doc.id}`
      mount(collection, 'beforeChange', async ({ data, req }: any) => {
        if (req.context.first) {
          await payload.create({ collection: textCollectionSlug, data: { text }, req })
        }
        return data
      })
      const seen = landInside(collection, () =>
        payload.update({ id: doc.id, collection, data: { description: 'by B' } }),
      )
      await payload.update({
        id: doc.id,
        collection,
        context: { first: true },
        data: { title: `by A ${doc.id}` },
      })
      expect(seen.runs).toBe(2)
      const { totalDocs } = await payload.count({
        collection: textCollectionSlug,
        where: { text: { equals: text } },
      })
      expect(totalDocs).toBe(1)
    }
  })

  it('a save inside another save goes up: the outer one runs again as a whole', async () => {
    if (!hasTransactions) {
      return
    }
    const post = await createPost()
    const outer = await payload.create({
      collection: draftCollectionSlug,
      data: { description: 'outer', title: `outer ${Date.now()}` },
    })
    let innerRuns = 0
    mount(versionCollectionSlug, 'beforeChange', ({ data, req }: any) => {
      if (req.context.first) {
        innerRuns++
      }
      return data
    })
    const seen = landInside(
      draftCollectionSlug,
      async (run, req) => {
        // The transaction has read the post before somebody else changes it.
        await payload.findByID({ id: post.id, collection: versionCollectionSlug, req })
        if (run === 1) {
          await describePost(post.id, 'by B')
        }
        await payload.update({
          id: post.id,
          collection: versionCollectionSlug,
          data: { title: `inner ${post.id}` },
          req,
        })
      },
      { times: Infinity },
    )
    await payload.update({
      id: outer.id,
      collection: draftCollectionSlug,
      context: { first: true },
      data: { description: 'by A' },
    })
    expect(seen.runs).toBe(2)
    expect(innerRuns).toBe(2)
    expect(await readPost(post.id)).toMatchObject({
      description: 'by B',
      title: `inner ${post.id}`,
    })
  })

  it("in the caller's transaction the refusal is handed to the caller, after one run", async () => {
    if (!hasTransactions) {
      return
    }
    const post = await createPost()
    const seen = landInside(versionCollectionSlug, () => describePost(post.id, 'by B'))
    const req = await createLocalReq({}, payload)
    req.transactionID = (await payload.db.beginTransaction())!
    const error = await errorOf(
      payload.update({
        id: post.id,
        collection: versionCollectionSlug,
        context: { first: true },
        data: { title: 'never' },
        req,
      }),
    )
    expect(error?.code).toBe(112)
    expect(seen.runs).toBe(1)
    expect((await readPost(post.id)).title).toBe(post.title)
  })

  it('a refusal after its own write is passed on, and the save never runs again', async () => {
    if (!hasTransactions) {
      return
    }
    const post = await createPost()
    const other = await createPost()
    const seen = landInside(
      versionCollectionSlug,
      async (_run, req) => {
        delete req.context.first
        await describePost(other.id, 'by B')
        await payload.update({
          id: other.id,
          collection: versionCollectionSlug,
          data: { description: 'by A' },
          req,
        })
      },
      { kind: 'afterChange', times: Infinity },
    )
    const error = await errorOf(
      payload.update({
        id: post.id,
        collection: versionCollectionSlug,
        context: { first: true },
        data: { description: 'never' },
      }),
    )
    expect(error?.code).toBe(112)
    expect(seen.runs).toBe(1)
    expect((await readPost(post.id)).description).toBe('stored')
    expect((await readPost(other.id)).description).toBe('by B')
  })

  it('a commit without an answer never runs the save again', async () => {
    if (!hasTransactions) {
      return
    }
    const post = await createPost()
    const seen = landInside(versionCollectionSlug, () => Promise.resolve())
    const { commitTransaction } = payload.db
    const unknown = Object.assign(new Error('no answer'), {
      name: 'MongoServerError',
      code: 251,
      hasErrorLabel: (label: string) => label === 'UnknownTransactionCommitResult',
    })
    payload.db.commitTransaction = async (id) => {
      await commitTransaction.call(payload.db, id)
      throw unknown
    }
    const error = await errorOf(
      payload.update({
        id: post.id,
        collection: versionCollectionSlug,
        context: { first: true },
        data: { description: 'written' },
      }),
    )
    payload.db.commitTransaction = commitTransaction
    expect(error).toBe(unknown)
    expect(seen.runs).toBe(1)
    expect((await readPost(post.id)).description).toBe('written')
  })

  it('a save that carries a file runs once and answers a conflict', async () => {
    const file = {
      name: 'note.txt',
      data: Buffer.from('first'),
      mimetype: 'text/plain',
      size: 5,
    }
    const media = await payload.create({ collection: mediaCollectionSlug, data: {}, file })
    const seen = landInside(mediaCollectionSlug, () =>
      payload.update({ id: media.id, collection: mediaCollectionSlug, data: { focalX: 10 } }),
    )
    const error = await errorOf(
      payload.update({
        id: media.id,
        collection: mediaCollectionSlug,
        context: { first: true },
        data: {},
        file: { ...file, name: 'other.txt', data: Buffer.from('other') },
      }),
    )
    expect(error).toBeInstanceOf(VersionConflict)
    expect(seen.runs).toBe(1)
    const stored = await payload.findByID({ id: media.id, collection: mediaCollectionSlug })
    expect(stored.filename).toBe(media.filename)
  })

  it('gives up after 5 seconds with a 409, nothing of it written, and the next save works', async () => {
    const post = await createPost()
    const seen = landInside(versionCollectionSlug, (run) => describePost(post.id, `by B ${run}`), {
      times: Infinity,
    })
    const startedAt = Date.now()
    const save = () =>
      payload.update({
        id: post.id,
        collection: versionCollectionSlug,
        context: { first: true },
        data: { title: `by A ${post.id}` },
      })
    const error = await errorOf(save())
    expect(error).toBeInstanceOf(VersionConflict)
    expect((error as VersionConflict).status).toBe(409)
    expect(error?.message).toBe("Couldn't save. Please try again.")
    expect(Date.now() - startedAt).toBeGreaterThan(4_000)
    expect(Date.now() - startedAt).toBeLessThan(8_000)
    expect(seen.runs).toBeGreaterThan(10)
    expect((await readPost(post.id)).title).toBe(post.title)

    for (const remove of removeHooks.splice(0)) {
      remove()
    }
    expect(await save()).toMatchObject({
      description: `by B ${seen.runs}`,
      title: `by A ${post.id}`,
    })
  })

  it('a bulk update runs again for a document somebody else changed', async () => {
    const posts = [await createPost(), await createPost()]
    let landed = false
    mount(versionCollectionSlug, 'beforeChange', async ({ data, originalDoc, req }: any) => {
      if (req.context.first && !landed && originalDoc.id === posts[1]!.id) {
        landed = true
        const title = `by B ${originalDoc.id}`
        await payload.update({
          id: originalDoc.id,
          collection: versionCollectionSlug,
          data: { title },
        })
      }
      return data
    })
    const result = await payload.update({
      collection: versionCollectionSlug,
      context: { first: true },
      data: { description: 'by A' },
      where: { id: { equals: posts[1]!.id } },
    })
    expect(result.errors).toEqual([])
    expect(result.docs).toHaveLength(1)
    expect(await readPost(posts[1]!.id)).toMatchObject({
      description: 'by A',
      title: `by B ${posts[1]!.id}`,
    })
  })

  it('a bulk update never runs again once one of its documents is written', async () => {
    if (!hasTransactions) {
      return
    }
    const posts = [await createPost(), await createPost()]
    let firstWritten!: () => void
    const written = new Promise<void>((resolve) => {
      firstWritten = resolve
    })
    let runs = 0
    mount(versionCollectionSlug, 'afterChange', ({ doc, req }: any) => {
      if (req.context.first && doc.id === posts[0]!.id) {
        runs++
        firstWritten()
      }
      return doc
    })
    mount(versionCollectionSlug, 'beforeChange', async ({ data, originalDoc, req }: any) => {
      if (req.context.first && originalDoc.id === posts[1]!.id) {
        await written
        await describePost(posts[1]!.id, 'by B')
      }
      return data
    })
    const error = await errorOf(
      payload.update({
        collection: versionCollectionSlug,
        context: { first: true },
        data: { description: 'by A' },
        where: { id: { in: posts.map(({ id }) => id) } },
      }),
    )
    expect(error).toBeTruthy()
    expect(runs).toBe(1)
    expect((await readPost(posts[0]!.id)).description).toBe('stored')
    expect((await readPost(posts[1]!.id)).description).toBe('by B')
  })
})
