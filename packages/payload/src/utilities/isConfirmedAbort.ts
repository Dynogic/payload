/**
 * Fork #144: whether the database refused a transaction and says that nothing of it was written.
 *
 * MongoDB answers a write that meets another writer's with 112 (WriteConflict), and every later
 * call in that transaction with 251 (NoSuchTransaction). Both carry the label
 * `TransientTransactionError`: the transaction is gone and may be run again from its start. A
 * commit without an answer (`UnknownTransactionCommitResult`) may have been written, so it is
 * never a confirmed abort.
 *
 * Read from the error's own marks, never with `instanceof`: the driver belongs to the adapter.
 */
export const isConfirmedAbort = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') {
    return false
  }

  const { name, code, hasErrorLabel } = error as {
    code?: unknown
    hasErrorLabel?: unknown
    name?: unknown
  }

  if (name !== 'MongoServerError' || (code !== 112 && code !== 251)) {
    return false
  }

  if (typeof hasErrorLabel !== 'function') {
    return false
  }

  return (
    hasErrorLabel.call(error, 'TransientTransactionError') === true &&
    hasErrorLabel.call(error, 'UnknownTransactionCommitResult') !== true
  )
}
