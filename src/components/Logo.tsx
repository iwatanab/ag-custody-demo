/**
 * The app's mark: two overlapping rounded squares, a record and a record
 * that references it, with their shared area cut out. Drawn here; it is not
 * derived from any other project's logo.
 */
import {View} from 'react-native'
import Svg, {Path} from 'react-native-svg'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'

/** The app's name, as the interface shows it. Record types and the protocol keep their own names. */
export const APP_NAME = 'Fencepost'

/** Two squares of side 15 on a 24 grid, offset by 9, corner radius 4.5. */
const MARK =
  'M4.5 0h6A4.5 4.5 0 0 1 15 4.5v6A4.5 4.5 0 0 1 10.5 15h-6A4.5 4.5 0 0 1 0 10.5v-6A4.5 4.5 0 0 1 4.5 0Z' +
  'M13.5 9h6A4.5 4.5 0 0 1 24 13.5v6A4.5 4.5 0 0 1 19.5 24h-6A4.5 4.5 0 0 1 9 19.5v-6A4.5 4.5 0 0 1 13.5 9Z'

export function LogoMark({size = 28, color}: {size?: number; color?: string}) {
  const t = useTheme()
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={MARK} fill={color ?? t.palette.primary_500} fillRule="evenodd" />
    </Svg>
  )
}

/** The mark with the app's name beside it. */
export function Logo({size = 28, showName = true}: {size?: number; showName?: boolean}) {
  return (
    <View
      style={[a.flex_row, a.align_center, {gap: size * 0.36}]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={APP_NAME}>
      <LogoMark size={size} />
      {showName && (
        <Text style={[a.font_bold, {fontSize: size * 0.72, letterSpacing: -0.2, lineHeight: size}]}>{APP_NAME}</Text>
      )}
    </View>
  )
}
