import type { FormField, FormState } from 'payload'

import { describe, expect, it } from 'vitest'

import { fieldReducer } from './fieldReducer.js'

/**
 * Fork change #146 — a save's answer never overwrites what was changed after it was sent.
 *
 * The scene: a rule of two fields (how many, for whom) is taken away, the autosave leaves, and the
 * rule is added again before the answer is there. `isModified` marks only the field changed last,
 * so the answer emptied the other one and the rule was gone.
 */

const field = (value: unknown): FormField => ({ initialValue: value, valid: true, value })

const set = (state: FormState, path: string, value: unknown): FormState =>
  fieldReducer(state, { type: 'UPDATE', path, value })

/** What the server answers to a save: the values it was sent, or a hook's own. */
const answerTo = (sent: FormState, hooks: Record<string, unknown> = {}): FormState =>
  Object.fromEntries(
    Object.entries(sent).map(([path, { value }]) => [
      path,
      field(path in hooks ? hooks[path] : value),
    ]),
  )

const land = (
  state: FormState,
  serverState: FormState,
  sentState?: FormState,
  acceptValues: { overrideLocalChanges?: boolean } | boolean = { overrideLocalChanges: false },
): FormState =>
  fieldReducer(state, {
    type: 'MERGE_SERVER_STATE',
    acceptValues,
    prevStateRef: { current: {} },
    sentState,
    serverState,
  })

const values = (state: FormState) =>
  Object.fromEntries(Object.entries(state).map(([path, { value }]) => [path, value]))

describe('the answer of a save that is late (#146)', () => {
  it('keeps both of two fields changed after the save was sent', () => {
    const start: FormState = { count: field(1), for: field('anyone') }
    const sent = set(set(start, 'for', null), 'count', null)
    const now = set(set(sent, 'for', 'anyone'), 'count', 3)

    expect(values(land(now, answerTo(sent), sent))).toEqual({ count: 3, for: 'anyone' })
  })

  it('keeps a field changed again after the save, then another one', () => {
    const start: FormState = { name: field('Sky'), price: field(10) }
    const sent = set(start, 'name', 'Night')
    const now = set(set(sent, 'name', 'Night sky'), 'price', 49)

    expect(values(land(now, answerTo(sent), sent))).toEqual({ name: 'Night sky', price: 49 })
  })

  it('takes what a hook made of a field nobody touched since', () => {
    const start: FormState = { name: field('Night sky'), price: field(10), slug: field('') }
    const sent = set(start, 'name', 'Night sky')
    const now = set(sent, 'price', 49)

    expect(values(land(now, answerTo(sent, { slug: 'night-sky' }), sent))).toEqual({
      name: 'Night sky',
      price: 49,
      slug: 'night-sky',
    })
  })

  it('leaves the field typed in alone when a hook trims it, as before', () => {
    const start: FormState = { name: field('') }
    const sent = set(start, 'name', 'Night ')

    expect(values(land(sent, answerTo(sent, { name: 'Night' }), sent))).toEqual({ name: 'Night ' })
  })

  it('compares json by its content, not by its object', () => {
    const start: FormState = { design: field({ colors: ['blue'] }), name: field('a') }
    const sent = start
    const same = set({ ...start, design: field({ colors: ['blue'] }) }, 'name', 'b')
    const changed = set(set(start, 'design', { colors: ['red'] }), 'name', 'b')
    const answer = answerTo(sent, { design: { colors: ['blue'], drawn: true } })

    expect(land(same, answer, sent).design.value).toEqual({ colors: ['blue'], drawn: true })
    expect(land(changed, answer, sent).design.value).toEqual({ colors: ['red'] })
  })

  it('keeps the rows added and typed in after the save was sent', () => {
    const row = (id: string) => ({ id, lastRenderedPath: '' })
    const sent: FormState = {
      list: { rows: [row('a')], valid: true, value: 1 },
      'list.0.id': field('a'),
      'list.0.text': field('one'),
    }
    const now = set(
      {
        ...sent,
        list: { rows: [row('a'), row('b')], valid: true, value: 2 },
        'list.0.text': field('one, changed'),
        'list.1.id': field('b'),
        'list.1.text': field(''),
      },
      'list.1.text',
      'two',
    )
    const answer: FormState = {
      ...answerTo(sent),
      list: { rows: [row('a')], valid: true, value: 1 },
    }
    const landed = land(now, answer, sent)

    expect(landed.list.value).toBe(2)
    expect(landed.list.rows?.map(({ id }) => id)).toEqual(['a', 'b'])
    expect(landed['list.0.text'].value).toBe('one, changed')
    expect(landed['list.1.text'].value).toBe('two')
  })

  it('a save somebody pressed is still answered in full', () => {
    const sent = set({ name: field('a'), price: field(1) }, 'name', 'b')
    const now = set(sent, 'price', 2)

    expect(values(land(now, answerTo(sent), sent, true))).toEqual({ name: 'b', price: 1 })
  })
})
