import type { SanitizedCollectionConfig } from '../../../collections/config/types.js'
import type { JsonObject, PayloadRequest } from '../../../types/index.js'
import type { Field } from '../../config/types.js'

import { describe, expect, it } from 'vitest'

import { afterRead } from '../afterRead/index.js'
import { beforeChange } from '../beforeChange/index.js'
import { beforeValidate } from '../beforeValidate/index.js'

// A stored group (or named tab) can be NULL (a raw write, an older shape). Every
// field-hook phase treats it as absent: the group's leaves read an empty object,
// never `null`, so a leaf read never throws `Cannot read properties of null`.
const fields: Field[] = [
  {
    name: 'image',
    type: 'group',
    fields: [
      { name: 'state', type: 'text' },
      {
        name: 'inner',
        type: 'group',
        fields: [{ name: 'note', type: 'text' }],
      },
    ],
  },
  {
    type: 'tabs',
    tabs: [{ name: 'named', fields: [{ name: 'title', type: 'text' }] }],
  },
]

const collection = {
  fields,
  flattenedFields: [],
  slug: 'posts',
} as unknown as SanitizedCollectionConfig

const req = {
  context: {},
  payload: { config: { localization: false } },
} as unknown as PayloadRequest

describe('a null group is read as an absent one', () => {
  it('afterRead: fills a null group (and a null group inside it) with {}', async () => {
    const doc = (await afterRead({
      collection,
      context: {},
      depth: 0,
      doc: { id: '1', image: null, named: null } as JsonObject,
      draft: false,
      fallbackLocale: null,
      global: null,
      locale: 'en',
      overrideAccess: true,
      req,
      showHiddenFields: false,
    })) as JsonObject

    expect(doc.image).toEqual(expect.any(Object))
    expect(doc.image).not.toBeNull()
    expect(doc.named).toEqual(expect.any(Object))
  })

  it('afterRead: a null group nested in a present group', async () => {
    const doc = (await afterRead({
      collection,
      context: {},
      depth: 0,
      doc: { id: '1', image: { state: 'ready', inner: null } } as JsonObject,
      draft: false,
      fallbackLocale: null,
      global: null,
      locale: 'en',
      overrideAccess: true,
      req,
      showHiddenFields: false,
    })) as JsonObject

    expect((doc.image as JsonObject).state).toBe('ready')
    expect((doc.image as JsonObject).inner).toEqual(expect.any(Object))
    expect((doc.image as JsonObject).inner).not.toBeNull()
  })

  it('beforeValidate: a null group in the data and in the stored doc', async () => {
    const data = await beforeValidate({
      collection,
      context: {},
      data: { image: null, named: null } as JsonObject,
      doc: { image: null, named: null } as JsonObject,
      global: null,
      operation: 'update',
      overrideAccess: true,
      req,
    })

    expect(data.image).toEqual(expect.any(Object))
    expect(data.image).not.toBeNull()
    expect(data.named).toEqual(expect.any(Object))
  })

  it('beforeChange: a null group in the data and in the stored doc', async () => {
    const data = await beforeChange({
      collection,
      context: {},
      data: { image: null, named: null } as JsonObject,
      doc: { image: null, named: null } as JsonObject,
      docWithLocales: { image: null, named: null } as JsonObject,
      global: null,
      operation: 'update',
      req,
      skipValidation: true,
    })

    expect(data.image).toEqual(expect.any(Object))
    expect(data.image).not.toBeNull()
    expect(data.named).toEqual(expect.any(Object))
  })
})
