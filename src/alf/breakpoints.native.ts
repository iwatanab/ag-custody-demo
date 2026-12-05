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
