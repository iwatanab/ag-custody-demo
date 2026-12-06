/**
 * Ported from Bluesky's `src/components/Layout/index.tsx` (MIT, see
 * NOTICE.md). `Screen` is the outermost component of every screen, `Content`
 * the default scroll view, and `Center` keeps content in the 600px column.
 */
import {createContext, memo, type ReactNode, useContext, useMemo} from 'react'
import {ScrollView, type ScrollViewProps, type StyleProp, View, type ViewProps, type ViewStyle} from 'react-native'
import {useSafeAreaInsets} from 'react-native-safe-area-context'

import {atoms as a, useBreakpoints, useLayoutBreakpoints, useTheme, web} from '#/alf'
import {CENTER_COLUMN_OFFSET, CENTER_COLUMN_WIDTH} from '#/components/Layout/const'
import {IS_WEB} from '#/env'
import {useShellLayout} from '#/state/shell'

export * from '#/components/Layout/const'
export * as Header from '#/components/Layout/Header'

/** Set inside views that are already offset, so they are not offset twice. */
export const OffsetContext = createContext({isWithinOffsetView: false})

export const Screen = memo(function Screen({style, noInsetTop, ...props}: ViewProps & {noInsetTop?: boolean}) {
  const {top} = useSafeAreaInsets()
  const {gtMobile} = useBreakpoints()
  return (
    <>
      {IS_WEB ? <WebCenterBorders /> : gtMobile ? <NativeCenterBorders /> : null}
      {/* `data-screen` and `data-column` let scripts/critique.py check that a screen keeps to its column. */}
      <View style={[a.flex_1, {paddingTop: noInsetTop ? 0 : top}, style]} {...props} {...(web({dataSet: {screen: 'true'}}) ?? {})} />
    </>
  )
})

export const Content = memo(function Content({
  children,
  style,
  contentContainerStyle,
  ...props
}: ScrollViewProps & {children?: ReactNode}) {
  const t = useTheme()
  const {gtMobile} = useBreakpoints()
  const {footerHeight} = useShellLayout()
  const offset = useMemo(() => ({isWithinOffsetView: true}), [])
  if (IS_WEB) {
    // As on Bluesky's web app, the document scrolls, so the header can stick
    // to the top of the window and the browser keeps its scroll position.
    return (
      <View style={[a.w_full, {paddingBottom: footerHeight}, style as StyleProp<ViewStyle>]}>
        <Center style={contentContainerStyle as StyleProp<ViewStyle>}>{children}</Center>
      </View>
    )
  }
  return (
    <ScrollView
      style={[a.flex_1, a.w_full, style]}
      contentContainerStyle={[
        !IS_WEB && gtMobile && {width: '100%', maxWidth: CENTER_COLUMN_WIDTH, alignSelf: 'center'},
        {paddingBottom: footerHeight},
        contentContainerStyle,
      ]}
      indicatorStyle={t.scheme === 'dark' ? 'white' : 'black'}
      keyboardShouldPersistTaps="handled"
      {...props}>
      {IS_WEB ? (
        <Center>{children}</Center>
      ) : (
        <OffsetContext.Provider value={offset}>{children}</OffsetContext.Provider>
      )}
    </ScrollView>
  )
})

/** Keeps its children in the center column, offset as the shell is. */
export const Center = memo(function Center({children, style, ...props}: ViewProps & {style?: StyleProp<ViewStyle>}) {
  const {isWithinOffsetView} = useContext(OffsetContext)
  const {gtMobile} = useBreakpoints()
  const {centerColumnOffset} = useLayoutBreakpoints()
  const ctx = useMemo(() => ({isWithinOffsetView: true}), [])
  return (
    <View
      style={[
        a.w_full,
        a.mx_auto,
        gtMobile && {maxWidth: CENTER_COLUMN_WIDTH},
        !isWithinOffsetView && {transform: [{translateX: centerColumnOffset ? CENTER_COLUMN_OFFSET : 0}]},
        style,
      ]}
      {...props}
      {...(web({dataSet: {column: 'center'}}) ?? {})}>
      <OffsetContext.Provider value={ctx}>{children}</OffsetContext.Provider>
    </View>
  )
})

/** The borders either side of the center column, as on Bluesky's web app. */
const WebCenterBorders = memo(function WebCenterBorders() {
  const t = useTheme()
  const {gtMobile} = useBreakpoints()
  const {centerColumnOffset} = useLayoutBreakpoints()
  return gtMobile ? (
    <View
      pointerEvents="none"
      style={[
        a.fixed,
        a.inset_0,
        a.border_l,
        a.border_r,
        t.atoms.border_contrast_low,
        web({
          width: CENTER_COLUMN_WIDTH + 2,
          left: '50%',
          transform: [{translateX: '-50%'}, {translateX: centerColumnOffset ? CENTER_COLUMN_OFFSET : 0}],
        }),
      ]}
    />
  ) : null
})

const NativeCenterBorders = memo(function NativeCenterBorders() {
  const t = useTheme()
  return (
    <View
      pointerEvents="none"
      style={[
        a.absolute,
        a.top_0,
        a.bottom_0,
        a.border_l,
        a.border_r,
        t.atoms.border_contrast_low,
        {alignSelf: 'center', width: CENTER_COLUMN_WIDTH + 2, zIndex: 1},
      ]}
    />
  )
})
