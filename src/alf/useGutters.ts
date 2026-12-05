/** Ported from Bluesky's `src/alf/util/useGutters.ts` (MIT, see NOTICE.md). */
import {tokens} from '@bsky.app/alf'

import {type Breakpoint, useBreakpoints} from '#/alf/breakpoints'

type Gutter = 'compact' | 'base' | 'wide' | 0

const gutters: Record<Exclude<Gutter, 0>, Record<Breakpoint | 'default', number>> = {
  compact: {default: tokens.space.sm, gtPhone: tokens.space.sm, gtMobile: tokens.space.md, gtTablet: tokens.space.md},
  base: {default: tokens.space.lg, gtPhone: tokens.space.lg, gtMobile: tokens.space.xl, gtTablet: tokens.space.xl},
  wide: {default: tokens.space.xl, gtPhone: tokens.space.xl, gtMobile: tokens.space._3xl, gtTablet: tokens.space._3xl},
}

export type Gutters = {paddingTop: number; paddingRight: number; paddingBottom: number; paddingLeft: number}

export function useGutters(gutter: [Gutter] | [Gutter, Gutter] | [Gutter, Gutter, Gutter, Gutter]): Gutters {
  const {activeBreakpoint} = useBreakpoints()
  let [top, right, bottom, left] = gutter
  if (right === undefined) {
    right = bottom = left = top
  } else if (bottom === undefined) {
    bottom = top
    left = right
  }
  const at = (g: Gutter | undefined) => (!g ? 0 : gutters[g][activeBreakpoint || 'default'])
  return {paddingTop: at(top), paddingRight: at(right), paddingBottom: at(bottom), paddingLeft: at(left)}
}
