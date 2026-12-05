/**
 * Links. On web a link renders as a real anchor, so middle-click and "open in
 * a new tab" work, as they do in Bluesky's `src/components/Link.tsx`; a plain
 * click navigates in the app.
 */
import {createContext, type ReactNode, useCallback, useContext, useState} from 'react'
import {type GestureResponderEvent, Pressable, type StyleProp, type TextStyle, View, type ViewStyle} from 'react-native'
import {type Href, useRouter} from 'expo-router'

import {atoms as a, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Text, type TextProps} from '#/components/Typography'

/**
 * Props that make a pressable navigate to `to`, as an anchor on web. A link
 * to where the person already is (`here`, a navigation tab that is current)
 * goes back to the top instead, as Bluesky's tabs do.
 */
export function useLinkProps(to: string, onNavigate?: () => void, here?: boolean) {
  const router = useRouter()
  const onPress = useCallback(
    (e: GestureResponderEvent) => {
      const ev = e as unknown as {metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; button?: number; preventDefault?: () => void}
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || (ev.button !== undefined && ev.button !== 0)) return
      ev.preventDefault?.()
      onNavigate?.()
      if (here) {
        if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo({top: 0, behavior: 'smooth'})
        return
      }
      router.push(to as Href)
    },
    [router, to, onNavigate, here],
  )
  return {onPress, ...(web({href: to}) ?? {})}
}

/**
 * Set inside a link, so links within it (an account chip in a record's body,
 * say) render as plain content: an anchor inside an anchor is invalid, and
 * the outer link already goes somewhere.
 */
const InsideLink = createContext(false)
export const useInsideLink = () => useContext(InsideLink)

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
  here,
  children,
}: {
  to: string
  label: string
  style?: StyleProp<ViewStyle>
  hoverStyle?: StyleProp<ViewStyle>
  onNavigate?: () => void
  selected?: boolean
  /** The link goes where the person already is: pressing it scrolls to the top. */
  here?: boolean
  children: ReactNode | ((state: {hovered: boolean}) => ReactNode)
}) {
  const [hovered, setHovered] = useState(false)
  const linkProps = useLinkProps(to, onNavigate, here)
  const inside = useInsideLink()
  if (inside) return <View style={[{minHeight: 24}, style]}>{typeof children === 'function' ? children({hovered: false}) : children}</View>
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      aria-selected={selected}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      {...linkProps}
      style={[a.transition_color, {minHeight: 24}, style, hovered && hoverStyle]}>
      <InsideLink.Provider value={true}>{typeof children === 'function' ? children({hovered}) : children}</InsideLink.Provider>
    </Pressable>
  )
}

/** Inline link text in the primary colour. */
export function InlineLink({to, style, children, ...rest}: TextProps & {to: string; style?: StyleProp<TextStyle>}) {
  const t = useTheme()
  const linkProps = useLinkProps(to)
  if (useInsideLink())
    return (
      <Text {...rest} style={style}>
        {children}
      </Text>
    )
  return (
    <Text {...rest} accessibilityRole="link" {...linkProps} style={[{color: tones(t).link}, style]}>
      {children}
    </Text>
  )
}
