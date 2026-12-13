import { describe, expect, it } from 'vitest'

import { isUnchangedDraft, sameStoredValue } from './isUnchangedDraft.js'

// Fork #141: a draft save that changes nothing writes no version.
describe('isUnchangedDraft', () => {
  const stored = {
    id: 'doc',
    _status: 'published',
    blocks: [{ id: 'b1', blockType: 'text', text: 'hello' }],
    createdAt: '2026-12-01T00:00:00.000Z',
    group: { a: 1, b: 'two' },
    relation: 'abc123',
    title: { en: 'Title', pt: 'Título' },
    updatedAt: '2026-12-01T00:00:00.000Z',
  }

  it('ignores the bookkeeping and a draft over the published version', () => {
    expect(
      isUnchangedDraft({
        incoming: {
          ...stored,
          _id: 'doc',
          _status: 'draft',
          createdAt: '2026-12-13T00:00:00.000Z',
          updatedAt: '2026-12-13T00:00:00.000Z',
        },
        stored,
      }),
    ).toBe(true)
  })

  it('takes a draft over a draft as unchanged', () => {
    expect(
      isUnchangedDraft({
        incoming: { ...stored, _status: 'draft' },
        stored: { ...stored, _status: 'draft' },
      }),
    ).toBe(true)
  })

  it('compares a status that is not a draft over a draft or the published version', () => {
    // A document that predates drafts (no `_status` stored).
    const { _status: _omit, ...noStatus } = stored
    expect(isUnchangedDraft({ incoming: { ...stored, _status: 'draft' }, stored: noStatus })).toBe(
      false,
    )
    // A localized status is data: compared whole.
    const localized = { ...stored, _status: { en: 'published', pt: 'draft' } }
    expect(isUnchangedDraft({ incoming: localized, stored: localized })).toBe(true)
    expect(
      isUnchangedDraft({
        incoming: { ...stored, _status: { en: 'draft', pt: 'draft' } },
        stored: localized,
      }),
    ).toBe(false)
  })

  it('answers changed for any changed value, at any depth', () => {
    const cases: Record<string, unknown>[] = [
      { ...stored, relation: 'other' },
      { ...stored, title: { en: 'Title', pt: 'Outro' } },
      { ...stored, group: { a: 2, b: 'two' } },
      { ...stored, blocks: [{ id: 'b1', blockType: 'text', text: 'hello!' }] },
      { ...stored, blocks: [] },
      { ...stored, extra: 'new field' },
      { ...stored, deletedAt: '2026-12-13T00:00:00.000Z' },
    ]
    for (const incoming of cases) {
      expect(isUnchangedDraft({ incoming: { ...incoming, _status: 'draft' }, stored })).toBe(false)
    }
  })

  it('answers changed when a stored value would be dropped', () => {
    const { relation: _omit, ...withoutRelation } = stored
    expect(isUnchangedDraft({ incoming: { ...withoutRelation, _status: 'draft' }, stored })).toBe(
      false,
    )
  })

  it('ignores key order, and takes undefined as missing but null as a value', () => {
    expect(
      isUnchangedDraft({
        incoming: {
          _status: 'draft',
          updatedAt: 'x',
          title: { pt: 'Título', en: 'Title' },
          relation: 'abc123',
          group: { b: 'two', a: 1 },
          createdAt: 'x',
          blocks: [{ text: 'hello', blockType: 'text', id: 'b1' }],
          id: 'doc',
          note: undefined,
        },
        stored,
      }),
    ).toBe(true)
    expect(
      isUnchangedDraft({ incoming: { ...stored, _status: 'draft', note: null }, stored }),
    ).toBe(false)
  })

  it('takes an empty object (a group with no value) as missing, never as null', () => {
    expect(sameStoredValue(undefined, {})).toBe(true)
    expect(sameStoredValue({ a: {} }, undefined)).toBe(true)
    expect(sameStoredValue({ a: 1, localized: {} }, { a: 1 })).toBe(true)
    expect(sameStoredValue({}, null)).toBe(false)
    expect(sameStoredValue({ a: null }, undefined)).toBe(false)
    expect(sameStoredValue({ a: { b: 1 } }, undefined)).toBe(false)
    expect(sameStoredValue([], undefined)).toBe(false)
  })

  it('counts array order', () => {
    expect(sameStoredValue([1, 2], [2, 1])).toBe(false)
    expect(sameStoredValue([1, 2], [1, 2])).toBe(true)
    expect(sameStoredValue([1], [1, undefined])).toBe(false)
  })

  it('takes a Date as its ISO string and an ObjectId as its hex string', () => {
    const instant = '2026-12-13T10:00:00.000Z'
    expect(sameStoredValue(new Date(instant), instant)).toBe(true)
    expect(sameStoredValue(new Date(instant), '2026-12-13T10:00:00.001Z')).toBe(false)
    const objectID = { toHexString: () => '507f1f77bcf86cd799439011' }
    expect(sameStoredValue(objectID, '507f1f77bcf86cd799439011')).toBe(true)
    expect(sameStoredValue(objectID, '507f1f77bcf86cd799439012')).toBe(false)
  })

  it('never takes values of different kinds as equal', () => {
    expect(sameStoredValue(1, '1')).toBe(false)
    expect(sameStoredValue(0, false)).toBe(false)
    expect(sameStoredValue(null, undefined)).toBe(false)
    expect(sameStoredValue({}, [])).toBe(false)
    expect(sameStoredValue(Number.NaN, Number.NaN)).toBe(true)
  })
})
