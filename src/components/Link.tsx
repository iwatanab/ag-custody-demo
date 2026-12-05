/**
 * Links. On web a link renders as a real anchor, so middle-click and "open in
 * a new tab" work, as they do in Bluesky's `src/components/Link.tsx`; a plain
 * click navigates in the app.
 */
import {type ReactNode, useCallback, useState} from 'react'
import {type GestureResponderEvent, Pressable, type StyleProp, type TextStyle, type ViewStyle} from 'react-native'
import {type Href, useRouter} from 'expo-router'

import {atoms as a, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Text, type TextProps} from '#/components/Typography'

/** Props that make a pressable navigate to `to`, as an anchor on web. */
export function useLinkProps(to: string, onNavigate?: () => void) {
  const router = useRouter()
  const onPress = useCallback(
    (e: GestureResponderEvent) => {
      const ev = e as unknown as {metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; button?: number; preventDefault?: () => void}
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || (ev.button !== undefined && ev.button !== 0)) return
      ev.preventDefault?.()
      onNavigate?.()
      router.push(to as Href)
    },
    [router, to, onNavigate],
  )
  return {onPress, ...(web({href: to}) ?? {})}
}

/**
 * A pressable area that navigates, with Bluesky's hover tint. It is at least
 * 24px tall, so even a one-line link meets the WCAG 2.5.8 target size.
 */
export function Link({
  to,
  label,
  style,
  hoverStyle,
  onNavigate,
  selected,
  children,
}: {
  to: string
  label: string
  style?: StyleProp<ViewStyle>
  hoverStyle?: StyleProp<ViewStyle>
  onNavigate?: () => void
  selected?: boolean
  children: ReactNode | ((state: {hovered: boolean}) => ReactNode)
}) {
  const [hovered, setHovered] = useState(false)
  const linkProps = useLinkProps(to, onNavigate)
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityState={selected !== undefined ? {selected} : undefined}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      {...linkProps}
      style={[a.transition_color, {minHeight: 24}, style, hovered && hoverStyle]}>
      {typeof children === 'function' ? children({hovered}) : children}
    </Pressable>
  )
}

/** Inline link text in the primary colour. */
export function InlineLink({to, style, children, ...rest}: TextProps & {to: string; style?: StyleProp<TextStyle>}) {
  const t = useTheme()
  const linkProps = useLinkProps(to)
  return (
    <Text {...rest} accessibilityRole="link" {...linkProps} style={[{color: tones(t).link}, style]}>
      {children}
    </Text>
  )
}
