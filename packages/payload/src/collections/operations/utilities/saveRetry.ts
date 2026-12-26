/**
 * Fork #144: how long an update is run again after another writer got in first (the database
 * refused its transaction, or the copy it read was superseded), counted from the first time that
 * happened. After it, the update fails with `VersionConflict` and has written nothing.
 */
export const SaveRetryMs = 5_000

/** The longest wait before a run. Short: the other writer is a save, over in a moment. */
const LongestWaitMs = 250

/**
 * The waits of one update. Each call waits a short random time, so that two writers which met do
 * not meet again, and answers `true`; it answers `false` at once when the time is up.
 */
export const createSaveRetry = (): (() => Promise<boolean>) => {
  let attempt = 0
  let giveUpAt: number | undefined

  return async () => {
    giveUpAt ??= performance.now() + SaveRetryMs
    const wait = Math.random() * Math.min(10 * 2 ** attempt, LongestWaitMs)
    attempt++

    if (performance.now() + wait >= giveUpAt) {
      return false
    }

    await new Promise((resolve) => setTimeout(resolve, wait))
    return true
  }
}

/** Puts `req.context` back to what it held before a run (its top-level keys). */
export const restoreContext = (
  context: Record<string, unknown>,
  before: Record<string, unknown>,
): void => {
  for (const key of Object.keys(context)) {
    if (!(key in before)) {
      delete context[key]
    }
  }
  Object.assign(context, before)
}
