/**
 * Ported from Bluesky's `src/components/Layout/Header/index.tsx` (MIT, see
 * NOTICE.md): a sticky 52px header in the center column, with slots for a
 * back or menu button on the left and an action on the right.
 *
 * A `Slot` is exactly one icon button wide, so the title stays centred on
 * iOS: put only an icon button in it. A button with words goes in an
 * `Action`, which is as wide as it needs to be.
 */
import {createContext, type ReactNode, useContext, useEffect} from 'react'
import {View} from 'react-native'
import {useRouter} from 'expo-router'

import {atoms as a, type TextStyleProp, useBreakpoints, useGutters, useLayoutBreakpoints, useTheme, web} from '#/alf'
import {Button, ButtonIcon} from '#/components/Button'
import {ArrowLeft, Menu} from '#/components/icons'
import {
  BUTTON_VISUAL_ALIGNMENT_OFFSET,
  CENTER_COLUMN_OFFSET,
  CENTER_COLUMN_WIDTH,
  HEADER_SLOT_SIZE,
} from '#/components/Layout/const'
import {APP_NAME} from '#/components/Logo'
import {Text} from '#/components/Typography'
import {IS_IOS, IS_WEB} from '#/env'
import {routes} from '#/lib/routes'
import {useSetDrawerOpen} from '#/state/shell'

const HITSLOP = {top: 30, bottom: 10, left: 30, right: 30}

export function Outer({children, noBottomBorder}: {children: ReactNode; noBottomBorder?: boolean}) {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const {gtMobile} = useBreakpoints()
  const {centerColumnOffset} = useLayoutBreakpoints()
  return (
    <View
      style={[
        a.w_full,
        !noBottomBorder && a.border_b,
        a.flex_row,
        a.align_center,
        a.gap_sm,
        web([a.sticky, {top: 0}, a.z_10]),
        t.atoms.bg,
        gutters,
        a.py_xs,
        {minHeight: 52},
        t.atoms.border_contrast_low,
        gtMobile && [a.mx_auto, {maxWidth: CENTER_COLUMN_WIDTH}],
        web({transform: [{translateX: centerColumnOffset ? CENTER_COLUMN_OFFSET : 0}]}),
      ]}
      {...(web({dataSet: {column: 'center'}}) ?? {})}>
      {children}
    </View>
  )
}

const AlignmentContext = createContext<'platform' | 'left'>('platform')

export function Content({children, align = 'platform'}: {children?: ReactNode; align?: 'platform' | 'left'}) {
  return (
    <View style={[a.flex_1, a.justify_center, IS_IOS && align === 'platform' && a.align_center, {minHeight: HEADER_SLOT_SIZE}]}>
      <AlignmentContext.Provider value={align}>{children}</AlignmentContext.Provider>
    </View>
  )
}

/** Room for one icon button (or none), so both sides of the title stay the same width. */
export function Slot({children}: {children?: ReactNode}) {
  return <View style={[a.z_50, {width: HEADER_SLOT_SIZE}]}>{children}</View>
}

/** A header action with words in it, such as "New chat" or "Review": as wide as its button. */
export function Action({children}: {children?: ReactNode}) {
  return <View style={[a.z_50, a.flex_shrink_0, a.align_end, {minWidth: HEADER_SLOT_SIZE}]}>{children}</View>
}

export function BackButton() {
  const router = useRouter()
  return (
    <Slot>
      <Button
        label="Back"
        size="small"
        variant="ghost"
        color="secondary"
        shape="round"
        hitSlop={HITSLOP}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(routes.home()))}
        style={[{marginLeft: -BUTTON_VISUAL_ALIGNMENT_OFFSET}, a.bg_transparent]}>
        <ButtonIcon icon={ArrowLeft} size="lg" />
      </Button>
    </Slot>
  )
}

/** Opens the drawer on phones. Larger screens show the left nav instead. */
export function MenuButton() {
  const setDrawerOpen = useSetDrawerOpen()
  const {gtMobile} = useBreakpoints()
  return gtMobile ? null : (
    <Slot>
      <Button
        label="Open menu"
        size="small"
        variant="ghost"
        color="secondary"
        shape="square"
        hitSlop={HITSLOP}
        onPress={() => setDrawerOpen(true)}
        style={[{marginLeft: -BUTTON_VISUAL_ALIGNMENT_OFFSET}, a.bg_transparent]}>
        <ButtonIcon icon={Menu} size="lg" />
      </Button>
    </Slot>
  )
}

export function TitleText({children, style}: {children: ReactNode} & TextStyleProp) {
  const {gtMobile} = useBreakpoints()
  const align = useContext(AlignmentContext)
  useEffect(() => {
    // The browser tab names the screen, as the header does.
    if (IS_WEB && typeof children === 'string') document.title = `${children} · ${APP_NAME}`
  }, [children])
  return (
    <Text
      accessibilityRole="header"
      style={[a.text_lg, a.font_semi_bold, a.leading_tight, IS_IOS && align === 'platform' && a.text_center, gtMobile && a.text_xl, style]}
      numberOfLines={2}>
      {children}
    </Text>
  )
}

export function SubtitleText({children, mono}: {children: ReactNode; mono?: boolean}) {
  const t = useTheme()
  const align = useContext(AlignmentContext)
  return (
    <Text
      mono={mono}
      style={[a.text_sm, a.leading_snug, IS_IOS && align === 'platform' && a.text_center, t.atoms.text_contrast_medium]}
      numberOfLines={1}>
      {children}
    </Text>
  )
}
