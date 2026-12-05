/**
 * Ported from Bluesky's `src/components/Button.tsx` (MIT, see NOTICE.md): the
 * same variants, colours, sizes and shapes, with hover and press states.
 */
import {createContext, type ReactNode, useContext, useMemo, useState} from 'react'
import {Pressable, type PressableProps, type StyleProp, type TextStyle, View, type ViewStyle} from 'react-native'

import {atoms as a, select, useAlf, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {type Icon, ICON_SIZES, type IconSize} from '#/components/icons'
import {Text, type TextProps} from '#/components/Typography'

export type ButtonVariant = 'solid' | 'outline' | 'ghost'
export type ButtonColor = 'primary' | 'secondary' | 'secondary_inverted' | 'negative' | 'primary_subtle'
export type ButtonSize = 'tiny' | 'small' | 'large'
export type ButtonShape = 'round' | 'square' | 'rectangular' | 'default'

type Ctx = {variant: ButtonVariant; color: ButtonColor; size: ButtonSize; shape: ButtonShape; disabled: boolean; hovered: boolean}
const ButtonContext = createContext<Ctx>({
  variant: 'solid',
  color: 'primary',
  size: 'small',
  shape: 'default',
  disabled: false,
  hovered: false,
})

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string
  variant?: ButtonVariant
  color?: ButtonColor
  size?: ButtonSize
  shape?: ButtonShape
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

export function Button({
  label,
  variant = 'solid',
  color = 'primary',
  size = 'small',
  shape = 'default',
  disabled = false,
  style,
  children,
  ...rest
}: ButtonProps) {
  const t = useTheme()
  const [hovered, setHovered] = useState(false)
  const isDisabled = !!disabled

  const {base, hover} = useMemo(() => {
    const base: StyleProp<ViewStyle>[] = []
    const hover: StyleProp<ViewStyle>[] = []
    if (variant === 'solid') {
      if (color === 'primary') {
        base.push({backgroundColor: isDisabled ? t.palette.primary_200 : tones(t).primarySolid})
        hover.push({backgroundColor: tones(t).primarySolidHover})
      } else if (color === 'secondary') {
        base.push(t.atoms.bg_contrast_50)
        hover.push(t.atoms.bg_contrast_100)
      } else if (color === 'secondary_inverted') {
        base.push({backgroundColor: isDisabled ? t.palette.contrast_600 : t.palette.contrast_900})
        hover.push({backgroundColor: t.palette.contrast_975})
      } else if (color === 'negative') {
        base.push({backgroundColor: isDisabled ? t.palette.negative_700 : tones(t).negativeSolid})
        hover.push({backgroundColor: tones(t).negativeSolidHover})
      } else if (color === 'primary_subtle') {
        base.push({backgroundColor: t.palette.primary_50})
        hover.push({backgroundColor: t.palette.primary_100})
      }
    } else if (variant === 'outline') {
      base.push(a.border, t.atoms.bg, {
        borderColor: color === 'primary' ? t.palette.primary_500 : t.palette.contrast_300,
      })
      hover.push(color === 'primary' ? {backgroundColor: t.palette.primary_50} : t.atoms.bg_contrast_50)
    } else {
      hover.push({backgroundColor: color === 'primary' ? t.palette.primary_100 : t.palette.contrast_50})
    }

    if (shape === 'default') {
      base.push(
        a.rounded_full,
        size === 'large'
          ? {paddingVertical: 12, paddingHorizontal: 24, gap: 6}
          : size === 'small'
            ? {paddingVertical: 8, paddingHorizontal: 14, gap: 5}
            : {paddingVertical: 5, paddingHorizontal: 10, gap: 3},
      )
    } else if (shape === 'rectangular') {
      base.push(
        size === 'large'
          ? {paddingVertical: 12, paddingHorizontal: 25, borderRadius: 10, gap: 3}
          : size === 'small'
            ? {paddingVertical: 8, paddingHorizontal: 13, borderRadius: 8, gap: 3}
            : {paddingVertical: 5, paddingHorizontal: 9, borderRadius: 6, gap: 2},
      )
    } else {
      const d = size === 'large' ? 44 : size === 'small' ? 33 : 25
      base.push(a.align_center, a.justify_center, {width: d, height: d})
      base.push(shape === 'round' ? a.rounded_full : size === 'tiny' ? {borderRadius: 6} : a.rounded_sm)
    }
    return {base, hover}
  }, [t, variant, color, size, shape, isDisabled])

  const ctx = useMemo(
    () => ({variant, color, size, shape, disabled: isDisabled, hovered}),
    [variant, color, size, shape, isDisabled, hovered],
  )

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: isDisabled}}
      disabled={isDisabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({pressed}) => [
        a.flex_row,
        a.align_center,
        a.justify_center,
        a.transition_color,
        base,
        (hovered || pressed) && !isDisabled && hover,
        style,
      ]}
      {...rest}>
      <ButtonContext.Provider value={ctx}>{children}</ButtonContext.Provider>
    </Pressable>
  )
}

export function useButtonTextStyle(): TextStyle[] {
  const t = useTheme()
  const {themeName} = useAlf()
  const {variant, color, size, disabled} = useContext(ButtonContext)
  const s: TextStyle[] = []
  if (variant === 'solid') {
    if (color === 'primary' || color === 'negative') {
      s.push({
        color: disabled && color === 'primary'
          ? select(themeName, {light: t.palette.white, dim: t.atoms.text_inverted.color as string, dark: t.atoms.text_inverted.color as string})
          : t.palette.white,
      })
    } else if (color === 'secondary') s.push(disabled ? {color: t.palette.contrast_300} : t.atoms.text_contrast_medium)
    else if (color === 'secondary_inverted') s.push(t.atoms.text_inverted)
    else if (color === 'primary_subtle') s.push({color: t.palette.primary_600})
  } else if (color === 'primary') {
    s.push({color: t.palette.primary_600, opacity: disabled ? 0.5 : 1})
  } else {
    s.push(t.atoms.text_contrast_medium)
  }
  if (size === 'large') s.push(a.text_md, a.font_medium)
  else if (size === 'small') s.push(a.text_sm, a.font_medium)
  else s.push(a.text_xs, a.font_semi_bold)
  return s
}

export function ButtonText({style, ...rest}: TextProps) {
  const s = useButtonTextStyle()
  return <Text {...rest} style={[a.text_center, s, style]} />
}

export function ButtonIcon({icon: Comp, size}: {icon: Icon; size?: IconSize}) {
  const {size: buttonSize, shape} = useContext(ButtonContext)
  const textStyle = useButtonTextStyle()
  const shorthand: IconSize = size ?? ({large: 'md', small: 'sm', tiny: 'xs'} as const)[buttonSize]
  const iconPx = ICON_SIZES[shorthand]
  const container = {large: 20, small: 17, tiny: 15}[buttonSize]
  const margin = shape === 'default' ? (buttonSize === 'tiny' ? -1 : -2) : 0
  return (
    <View style={[a.z_20, {width: container, height: container, marginLeft: margin, marginRight: margin}]}>
      <View
        style={[
          a.absolute,
          a.align_center,
          a.justify_center,
          {width: iconPx, height: iconPx, top: '50%', left: '50%', transform: [{translateX: -iconPx / 2}, {translateY: -iconPx / 2}]},
        ]}>
        <Comp size={shorthand} style={textStyle} />
      </View>
    </View>
  )
}
