/**
 * The admin's media-query breakpoints (fork #139), one home for both readers:
 * `RootProvider` hands them to `WindowInfoProvider` (`useWindowInfo().breakpoints`),
 * and `NavProvider` reads them with `window.matchMedia` before the first client
 * paint, because window-info only measures in a passive effect, a frame too
 * late to decide whether the nav starts open. They match the scss
 * `$breakpoint-*-width` values.
 */
export const adminBreakpoints = {
  l: '(max-width: 1440px)',
  m: '(max-width: 1024px)',
  s: '(max-width: 768px)',
  xs: '(max-width: 400px)',
} as const
