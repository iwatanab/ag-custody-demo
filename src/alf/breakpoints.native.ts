/**
 * Breakpoints on iOS and Android: the same thresholds as web
 * (src/alf/breakpoints.shared.ts), from the app window. The native shell has
 * no right rail, so the layout never offsets for one.
 */
import {useWindowDimensions} from 'react-native'

import {getBreakpoints, getLayoutBreakpoints} from '#/alf/breakpoints.shared'

export {type Breakpoint, BREAKPOINTS} from '#/alf/breakpoints.shared'

/** Native breakpoints follow the app window, not the device. */
export function useBreakpoints() {
  return getBreakpoints(useWindowDimensions().width)
}

export function useLayoutBreakpoints() {
  return {
    ...getLayoutBreakpoints(useWindowDimensions().width),
    // As in Bluesky: the native shell has no right rail to offset for.
    rightNavVisible: false,
    centerColumnOffset: false,
  }
}
