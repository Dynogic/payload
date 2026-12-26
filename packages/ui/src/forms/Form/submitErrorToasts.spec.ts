import { beforeEach, describe, expect, it } from 'vitest'

import { createSubmitErrorToasts } from './submitErrorToasts.js'

/** Fork change #145: one form's failed submits show one message, not one per try. */

describe('createSubmitErrorToasts', () => {
  let standing: Map<string, unknown>
  const toast = {
    dismiss: (id: string) => standing.delete(id),
    error: (message: unknown, { id }: { id: string }) => standing.set(id, message),
  }
  const messages = () => [...standing.values()]

  beforeEach(() => {
    standing = new Map()
  })

  it('shows one message however many submits fail', () => {
    const toasts = createSubmitErrorToasts({ formId: 'a', toast })

    for (let turn = 0; turn < 5; turn += 1) {
      toasts.forSubmit()('Could not save')
    }

    expect(messages()).toEqual(['Could not save'])
    expect([...standing.keys()]).toEqual([toasts.firstId])
  })

  it('shows the reason of the last submit', () => {
    const toasts = createSubmitErrorToasts({ formId: 'a', toast })

    toasts.forSubmit()('Could not save')
    toasts.forSubmit()('Please correct invalid fields')

    expect(messages()).toEqual(['Please correct invalid fields'])
  })

  it('keeps the several errors of one submit, and drops them at the next that fails', () => {
    const toasts = createSubmitErrorToasts({ formId: 'a', toast })
    const first = toasts.forSubmit()

    first('One')
    first('Two')
    first('Three')
    expect(messages()).toEqual(['One', 'Two', 'Three'])

    const second = toasts.forSubmit()

    second('Four')
    second('Five')
    expect(messages()).toEqual(['Four', 'Five'])
  })

  it('leaves the messages of another form alone', () => {
    createSubmitErrorToasts({ formId: 'a', toast }).forSubmit()('A')
    createSubmitErrorToasts({ formId: 'b', toast }).forSubmit()('B')

    expect(messages()).toEqual(['A', 'B'])
  })
})
