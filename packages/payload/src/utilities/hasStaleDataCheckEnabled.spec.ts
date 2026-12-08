import { describe, expect, it } from 'vitest'

import { hasStaleDataCheckEnabled } from './getVersionsConfig.js'

// Fork #135: the edit view's "Document modified" check runs unless autosave or
// `admin.disableStaleDataCheck` turns it off.
describe('hasStaleDataCheckEnabled', () => {
  it('is on for an entity with no autosave and no opt-out', () => {
    expect(hasStaleDataCheckEnabled({})).toBe(true)
    expect(hasStaleDataCheckEnabled({ admin: {} })).toBe(true)
    expect(hasStaleDataCheckEnabled({ versions: { drafts: true } })).toBe(true)
    expect(hasStaleDataCheckEnabled({ admin: { disableStaleDataCheck: false } })).toBe(true)
  })

  it('is off when the entity opts out', () => {
    expect(hasStaleDataCheckEnabled({ admin: { disableStaleDataCheck: true } })).toBe(false)
    expect(
      hasStaleDataCheckEnabled({
        admin: { disableStaleDataCheck: true },
        versions: { drafts: true },
      }),
    ).toBe(false)
  })

  it('is off under autosave, as upstream', () => {
    expect(hasStaleDataCheckEnabled({ versions: { drafts: { autosave: true } } })).toBe(false)
  })

  it('is off for no entity', () => {
    expect(hasStaleDataCheckEnabled(undefined as never)).toBe(false)
  })
})
