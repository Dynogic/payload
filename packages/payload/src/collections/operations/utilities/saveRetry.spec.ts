import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createSaveRetry, restoreContext, SaveRetryMs } from './saveRetry.js'

describe('createSaveRetry', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('waits short random times and gives up after 5 seconds, counted from the first call', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const waitToRunAgain = createSaveRetry()
    // The save's own first run does not count.
    await vi.advanceTimersByTimeAsync(60_000)

    const startedAt = performance.now()
    const waits: number[] = []
    for (;;) {
      const before = performance.now()
      const answer = waitToRunAgain()
      await vi.runAllTimersAsync()
      if (!(await answer)) {
        break
      }
      waits.push(performance.now() - before)
    }

    expect(waits.slice(0, 7)).toEqual([5, 10, 20, 40, 80, 125, 125])
    expect(performance.now() - startedAt).toBeLessThanOrEqual(SaveRetryMs)
    expect(performance.now() - startedAt).toBeGreaterThan(SaveRetryMs - 250)
  })
})

describe('restoreContext', () => {
  it('takes away what a run added and puts back what it changed', () => {
    const context: Record<string, unknown> = { kept: 1, mark: 'before' }
    const before = { ...context }
    context.mark = 'during'
    context.added = true
    delete context.kept
    restoreContext(context, before)
    expect(context).toEqual({ kept: 1, mark: 'before' })
  })
})
