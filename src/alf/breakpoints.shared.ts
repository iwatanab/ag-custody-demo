/**
 * Ported from Bluesky's `src/alf/breakpoints.shared.ts` (MIT, see NOTICE.md).
 * Web and native use the same width thresholds.
 */
export type Breakpoint = 'gtPhone' | 'gtMobile' | 'gtTablet'

export const BREAKPOINTS = {
  phone: 500,
  mobile: 800,
  tablet: 1300,
  rightNav: 1100,
} as const

export function getBreakpoints(width: number): Record<Breakpoint, boolean> & {
  activeBreakpoint: Breakpoint | undefined
} {
  const gtPhone = width >= BREAKPOINTS.phone
  const gtMobile = width >= BREAKPOINTS.mobile
  const gtTablet = width >= BREAKPOINTS.tablet
  return {
    gtPhone,
    gtMobile,
    gtTablet,
    activeBreakpoint: gtTablet ? 'gtTablet' : gtMobile ? 'gtMobile' : gtPhone ? 'gtPhone' : undefined,
  }
}

export function getLayoutBreakpoints(width: number) {
  return {
    rightNavVisible: width >= BREAKPOINTS.rightNav,
    centerColumnOffset: width >= BREAKPOINTS.rightNav && width <= BREAKPOINTS.tablet,
    leftNavMinimal: width <= BREAKPOINTS.tablet,
  }
}
