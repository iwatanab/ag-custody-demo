/**
 * Ported from Bluesky's `src/alf/fonts.ts` (MIT, see NOTICE.md). Inter is the
 * theme font: one variable family on iOS and web, static weights on Android.
 */
import {type FontVariant, type TextStyle} from 'react-native'

import {IS_ANDROID, IS_WEB} from '#/env'

export type MutableTextStyle = {-readonly [K in keyof TextStyle]: TextStyle[K]}

const WEB_FONT_FAMILIES = `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"`

/** A monospace stack for NSIDs, DIDs, CIDs and other protocol strings. */
export const MONO_FAMILY = IS_WEB
  ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace'
  : IS_ANDROID
    ? 'monospace'
    : 'Menlo'

export function applyFonts(style: MutableTextStyle) {
  if (style.fontFamily === MONO_FAMILY) return
  if (IS_ANDROID) {
    style.fontFamily =
      {
        400: 'Inter-Regular',
        500: 'Inter-Medium',
        600: 'Inter-SemiBold',
        700: 'Inter-Bold',
        800: 'Inter-Bold',
        900: 'Inter-Bold',
      }[String(style.fontWeight || '400')] || 'Inter-Regular'
    if (style.fontStyle === 'italic') {
      style.fontFamily = style.fontFamily === 'Inter-Regular' ? 'Inter-Italic' : `${style.fontFamily}Italic`
    }
    // Not supported on Android, where they break the styling.
    delete style.fontWeight
    delete style.fontStyle
  } else {
    style.fontFamily = style.fontStyle === 'italic' ? 'InterVariableItalic' : 'InterVariable'
  }

  if (IS_WEB) {
    style.fontFamily += `, ${WEB_FONT_FAMILIES}`
    // Disable contextual alternates and emoji overrides in Inter.
    style.fontVariant = (style.fontVariant || []).concat('no-contextual', 'unicode' as FontVariant)
  } else {
    style.fontVariant = (style.fontVariant || []).concat('no-contextual')
  }
}
