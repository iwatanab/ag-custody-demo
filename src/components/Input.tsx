/**
 * After Bluesky's `src/components/forms/Input.tsx` (MIT, see NOTICE.md):
 * a 10px-radius box on the contrast-50 surface, with a primary border and
 * tint on focus and a negative border when invalid.
 */
import {useState} from 'react'
import {TextInput, type TextInputProps, View} from 'react-native'

import {applyFonts, atoms as a, MONO_FAMILY, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {type MutableTextStyle} from '#/alf/fonts'
import {type Icon, Warning} from '#/components/icons'
import {Text} from '#/components/Typography'

export function Input({
  label,
  icon: Icon,
  invalid,
  mono,
  multiline,
  style,
  ...rest
}: TextInputProps & {label: string; icon?: Icon; invalid?: boolean; mono?: boolean}) {
  const t = useTheme()
  const [focused, setFocused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const input: MutableTextStyle = {
    ...a.text_md,
    color: t.atoms.text.color,
    lineHeight: Math.round(a.text_md.fontSize * 1.2),
    paddingTop: 13,
    paddingBottom: 13,
    minHeight: multiline ? 88 : undefined,
    textAlignVertical: multiline ? 'top' : undefined,
  }
  if (mono) input.fontFamily = MONO_FAMILY
  applyFonts(input)
  return (
    <View
      style={[a.flex_row, a.align_center, a.relative, a.w_full, a.px_md, {zIndex: 0}]}
      {...(web({onMouseOver: () => setHovered(true), onMouseOut: () => setHovered(false)}) ?? {})}>
      {Icon && (
        <View style={[a.z_20, a.pr_xs]} pointerEvents="none">
          <Icon size="md" style={{color: focused ? t.palette.primary_500 : t.palette.contrast_500}} />
        </View>
      )}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.palette.contrast_500}
        onFocus={e => {
          setFocused(true)
          rest.onFocus?.(e)
        }}
        onBlur={e => {
          setFocused(false)
          rest.onBlur?.(e)
        }}
        multiline={multiline}
        autoCorrect={false}
        style={[a.relative, a.z_20, a.flex_1, a.px_xs, input, web({paddingTop: 11, paddingBottom: 11, marginTop: 2, marginBottom: 2, outlineStyle: 'none'}), style]}
        {...rest}
      />
      <View
        pointerEvents="none"
        style={[
          a.z_10,
          a.absolute,
          a.inset_0,
          {borderRadius: 10, borderWidth: 1, borderColor: 'transparent'},
          t.atoms.bg_contrast_50,
          hovered && {borderColor: t.palette.contrast_100},
          focused && {backgroundColor: t.palette.primary_25, borderColor: t.palette.primary_500},
          invalid && {backgroundColor: t.palette.negative_25, borderColor: t.palette.negative_300},
        ]}
      />
    </View>
  )
}

/**
 * A label above an input, and a hint or an error below it, as Bluesky's
 * forms lay them out. Errors carry an icon
 * and words, not colour alone.
 */
export function Labeled({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string
  hint?: string
  error?: string | null
  required?: boolean
  children: React.ReactNode
}) {
  const t = useTheme()
  return (
    <View style={[a.gap_xs]}>
      <Text style={[a.text_sm, a.font_medium, t.atoms.text_contrast_medium]}>
        {label}
        {required ? <Text style={[a.text_sm, t.atoms.text_contrast_medium]}> · required</Text> : null}
      </Text>
      {children}
      {error ? (
        <View style={[a.flex_row, a.gap_xs, a.align_start]} accessibilityLiveRegion="polite">
          <Warning size="sm" style={{color: tones(t).negativeText, marginTop: 1}} />
          <Text style={[a.flex_1, a.text_sm, a.leading_snug, {color: tones(t).negativeText}]}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>{hint}</Text>
      ) : null}
    </View>
  )
}
