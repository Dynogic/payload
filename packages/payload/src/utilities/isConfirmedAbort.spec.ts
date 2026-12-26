import { describe, expect, it } from 'vitest'

import { isConfirmedAbort } from './isConfirmedAbort.js'

const refusal = (code: unknown, labels: string[], name = 'MongoServerError') =>
  Object.assign(new Error('refused'), {
    name,
    code,
    hasErrorLabel: (label: string) => labels.includes(label),
  })

describe('isConfirmedAbort', () => {
  it.each([112, 251])('takes %i with the label of a transaction that may run again', (code) => {
    expect(isConfirmedAbort(refusal(code, ['TransientTransactionError']))).toBe(true)
  })

  it('never takes a commit without an answer: it may have been written', () => {
    const labels = ['TransientTransactionError', 'UnknownTransactionCommitResult']
    expect(isConfirmedAbort(refusal(251, labels))).toBe(false)
    expect(isConfirmedAbort(refusal(251, ['UnknownTransactionCommitResult']))).toBe(false)
  })

  it('takes neither another code, another error nor one without the label', () => {
    expect(isConfirmedAbort(refusal(11000, ['TransientTransactionError']))).toBe(false)
    expect(isConfirmedAbort(refusal(112, []))).toBe(false)
    expect(isConfirmedAbort(refusal(112, ['TransientTransactionError'], 'MongoNetworkError'))).toBe(
      false,
    )
    expect(isConfirmedAbort({ name: 'MongoServerError', code: 112 })).toBe(false)
    expect(isConfirmedAbort(new Error('112'))).toBe(false)
    expect(isConfirmedAbort(null)).toBe(false)
    expect(isConfirmedAbort('112')).toBe(false)
  })
})
