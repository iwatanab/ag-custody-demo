/**
 * Ported from Bluesky's `src/components/Typography.tsx` and
 * `src/alf/typography.tsx` (MIT, see NOTICE.md). Relative line heights are
 * resolved against the font size, and Inter is applied per platform.
 */
import {type StyleProp, Text as RNText, type TextProps as RNTextProps, type TextStyle} from 'react-native'
import {utils} from '@bsky.app/alf'

import {applyFonts, atoms as a, MONO_FAMILY, useTheme, web} from '#/alf'
import {type MutableTextStyle} from '#/alf/fonts'
import {IS_NATIVE} from '#/env'

export type TextProps = RNTextProps & {
  /** Shows a tooltip on web hover. */
  title?: string
  /** Sets the monospace stack, for NSIDs, DIDs, CIDs and AT-URIs. */
  mono?: boolean
}

export function normalizeTextStyles(styles: StyleProp<TextStyle>): TextStyle {
  const s: MutableTextStyle = {...(utils.flatten(styles) as TextStyle)}
  s.fontSize = s.fontSize || a.text_md.fontSize
  if (s.lineHeight) {
    if (s.lineHeight !== 0 && s.lineHeight <= 2) s.lineHeight = Math.round(s.fontSize * s.lineHeight)
  } else if (!IS_NATIVE) {
    s.lineHeight = s.fontSize
  }
  applyFonts(s)
  return s
}

const clipFix = web({paddingBottom: 1, marginBottom: -1})

export function Text({children, style, mono, title, numberOfLines, ...rest}: TextProps) {
  const t = useTheme()
  const s = normalizeTextStyles([
    a.text_sm,
    t.atoms.text,
    a.leading_snug,
    numberOfLines === 1 && clipFix,
    mono && {fontFamily: MONO_FAMILY, letterSpacing: 0},
    style,
  ])
  return (
    <RNText
      {...rest}
      numberOfLines={numberOfLines}
      style={s}
      // react-native-web forwards `title` to the DOM element.
      {...(web({title}) ?? {})}>
      {children}
    </RNText>
  )
}

function heading(level: number) {
  return function Heading(props: TextProps) {
    return <Text {...(web({role: 'heading', 'aria-level': level}) ?? {accessibilityRole: 'header'})} {...props} />
  }
}
export const H1 = heading(1)
export const H2 = heading(2)
export const H3 = heading(3)
export const H4 = heading(4)

export function P({style, ...rest}: TextProps) {
  return <Text {...(web({role: 'paragraph'}) ?? {})} style={[a.text_md, a.leading_relaxed, style]} {...rest} />
}
