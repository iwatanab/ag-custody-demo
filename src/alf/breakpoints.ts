/**
 * Breakpoints on web, from the window's width (src/alf/breakpoints.shared.ts
 * holds the thresholds). `useBreakpoints` is for content; `useLayoutBreakpoints`
 * for the shell: when the left nav is minimal and when the right rail shows.
 */
import {useWindowDimensions} from 'react-native'

import {getBreakpoints, getLayoutBreakpoints} from '#/alf/breakpoints.shared'

export {type Breakpoint, BREAKPOINTS} from '#/alf/breakpoints.shared'

export function useBreakpoints() {
  return getBreakpoints(useWindowDimensions().width)
}

/** Fine-tuned breakpoints for the shell layout (web). */
export function useLayoutBreakpoints() {
  return getLayoutBreakpoints(useWindowDimensions().width)
}
