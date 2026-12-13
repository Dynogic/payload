// @vitest-environment jsdom
/**
 * FORK (#139): the nav decides open or closed BEFORE it marks itself hydrated.
 *
 * `WindowInfoProvider` starts with no breakpoints and measures in a passive
 * effect, so on the first client commit `useWindowInfo().breakpoints.l` is
 * undefined. Upstream's NavProvider marked itself hydrated in that commit with
 * the server's open state, and at <= 1440px the hydrated + open frame drew the
 * full nav column for ~20 ms before the measured breakpoint closed it again (a
 * layout shift of 0.31 on every full admin load at 1440). The provider now
 * reads the same media queries with `matchMedia` in a layout effect, so the
 * first hydrated commit already carries the right state. These tests record
 * every committed context value and require that no commit at <= 1440px is
 * hydrated and open.
 */
import { WindowInfoProvider } from '@faceless-ui/window-info'
import React, { act, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { adminBreakpoints } from '../../utilities/adminBreakpoints.js'
import { NavProvider, useNav } from './context.js'

const preference = vi.hoisted(() => ({ open: undefined as boolean | undefined }))

vi.mock('next/navigation.js', () => ({ usePathname: () => '/admin' }))
vi.mock('../../providers/Preferences/index.js', () => {
  const getPreference = () => Promise.resolve({ open: preference.open })
  const setPreference = () => Promise.resolve()
  return { usePreferences: () => ({ getPreference, setPreference }) }
})

const reactActEnvironment = globalThis as typeof globalThis & {
  IS_REACT_ACT_ENVIRONMENT: boolean
}
reactActEnvironment.IS_REACT_ACT_ENVIRONMENT = true

/** A `matchMedia` for a window `width` px wide (only `max-width` queries). */
function stubWidth(width: number) {
  window.innerWidth = width
  window.matchMedia = ((query: string) => {
    const max = /max-width:\s*(\d+)px/.exec(query)
    return {
      addEventListener: () => {},
      addListener: () => {},
      matches: max ? width <= Number(max[1]) : false,
      media: query,
      onchange: null,
      removeEventListener: () => {},
      removeListener: () => {},
    } as unknown as MediaQueryList
  }) as typeof window.matchMedia
}

type Commit = { hydrated: boolean; navOpen: boolean }

/** Mount the provider as RootProvider does and record every committed value. */
async function mount({ initialIsOpen, width }: { initialIsOpen: boolean; width: number }) {
  stubWidth(width)
  const commits: Commit[] = []
  const Probe = () => {
    const { hydrated, navOpen } = useNav()
    useLayoutEffect(() => {
      commits.push({ hydrated, navOpen })
    })
    return null
  }
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      React.createElement(
        WindowInfoProvider,
        { breakpoints: adminBreakpoints },
        React.createElement(NavProvider, { initialIsOpen }, React.createElement(Probe)),
      ),
    )
  })
  // the stored-preference read above the large break resolves a tick later
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  return {
    commits,
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

describe('NavProvider first state (fork #139)', () => {
  let unmount: (() => void) | undefined
  afterEach(() => {
    unmount?.()
    unmount = undefined
    preference.open = undefined
  })

  it('at 1440px the nav never commits hydrated and open, even when the server rendered it open', async () => {
    const mounted = await mount({ initialIsOpen: true, width: 1440 })
    unmount = mounted.unmount
    expect(mounted.commits.filter((c) => c.hydrated && c.navOpen)).toEqual([])
    expect(mounted.commits.at(-1)).toEqual({ hydrated: true, navOpen: false })
  })

  it('the first hydrated commit at 1024px is already closed', async () => {
    const mounted = await mount({ initialIsOpen: true, width: 1024 })
    unmount = mounted.unmount
    expect(mounted.commits.find((c) => c.hydrated)).toEqual({ hydrated: true, navOpen: false })
  })

  it('a phone (390px) starts closed', async () => {
    const mounted = await mount({ initialIsOpen: true, width: 390 })
    unmount = mounted.unmount
    expect(mounted.commits.filter((c) => c.hydrated && c.navOpen)).toEqual([])
    expect(mounted.commits.at(-1)).toEqual({ hydrated: true, navOpen: false })
  })

  it('above 1440px the stored preference holds: open stays open', async () => {
    preference.open = true
    const mounted = await mount({ initialIsOpen: true, width: 1600 })
    unmount = mounted.unmount
    expect(mounted.commits.find((c) => c.hydrated)).toEqual({ hydrated: true, navOpen: true })
    expect(mounted.commits.filter((c) => c.hydrated && !c.navOpen)).toEqual([])
  })

  it('above 1440px the stored preference holds: closed stays closed', async () => {
    preference.open = false
    const mounted = await mount({ initialIsOpen: false, width: 1600 })
    unmount = mounted.unmount
    expect(mounted.commits.filter((c) => c.navOpen)).toEqual([])
    expect(mounted.commits.at(-1)).toEqual({ hydrated: true, navOpen: false })
  })
})
