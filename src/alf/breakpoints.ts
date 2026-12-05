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
