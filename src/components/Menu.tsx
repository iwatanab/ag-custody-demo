/**
 * Menus for secondary actions, as Bluesky has them: on phones a sheet from
 * the bottom with large rows; on wider screens a small panel under the
 * button that opened it. Escape, a press outside, or choosing an item closes
 * it. One menu is open at a time.
 */
import {createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react'
import {BackHandler, Pressable, useWindowDimensions, View} from 'react-native'
import {useSafeAreaInsets} from 'react-native-safe-area-context'

import {atoms as a, useBreakpoints, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Button, ButtonIcon} from '#/components/Button'
import {type Icon, More} from '#/components/icons'
import {Overlaid} from '#/components/Toast'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'

export type MenuItem = {label: string; icon?: Icon; onPress: () => void; destructive?: boolean}
type Rect = {x: number; y: number; width: number; height: number}
type Open = {label: string; items: MenuItem[]; anchor?: Rect}
type Api = {open: (menu: Open) => void; close: () => void}

const Ctx = createContext<Api>({open: () => {}, close: () => {}})
export const useMenu = () => useContext(Ctx)

const ROW = 44
const WIDTH = 248

export function MenuProvider({children}: {children: ReactNode}) {
  const [menu, setMenu] = useState<Open | null>(null)
  const close = useCallback(() => setMenu(null), [])
  const api = useMemo(() => ({open: setMenu, close}), [close])
  useEffect(() => {
    if (!menu) return
    if (!IS_WEB) {
      // Android's back button closes the menu before it leaves the screen.
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close()
        return true
      })
      return () => sub.remove()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menu, close])
  return (
    <Ctx.Provider value={api}>
      <Overlaid overlay={menu ? <MenuView menu={menu} onClose={close} /> : null}>{children}</Overlaid>
    </Ctx.Provider>
  )
}

function MenuView({menu, onClose}: {menu: Open; onClose: () => void}) {
  const t = useTheme()
  const {gtMobile} = useBreakpoints()
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const sheet = !gtMobile || !menu.anchor
  const first = useRef<any>(null)
  useEffect(() => {
    if (IS_WEB) first.current?.focus?.()
  }, [])
  const height = menu.items.length * ROW + 12
  const anchor = menu.anchor
  const left = anchor ? Math.max(8, Math.min(anchor.x + anchor.width - WIDTH, window.width - WIDTH - 8)) : 0
  const below = anchor ? anchor.y + anchor.height + 6 : 0
  const top = anchor && below + height > window.height - 8 ? Math.max(8, anchor.y - height - 6) : below

  const item = (it: MenuItem, i: number) => {
    const color = it.destructive ? tones(t).negativeText : (t.atoms.text.color as string)
    return (
      <Pressable
        key={it.label}
        ref={i === 0 ? first : undefined}
        accessibilityRole="menuitem"
        accessibilityLabel={it.label}
        onPress={() => {
          onClose()
          it.onPress()
        }}
        // Focus shows the browser's ring, which appears for keyboard use only.
        style={({hovered, pressed}: any) => [
          a.flex_row,
          a.align_center,
          a.gap_md,
          a.px_lg,
          {minHeight: sheet ? 52 : ROW},
          (hovered || pressed) && t.atoms.bg_contrast_50,
          web({outlineOffset: -2}),
        ]}>
        {it.icon ? <it.icon size="md" style={{color}} /> : null}
        <Text style={[a.text_md, a.font_medium, {color}]}>{it.label}</Text>
      </Pressable>
    )
  }

  return (
    <View style={[a.absolute, a.inset_0, {zIndex: 70}, web({position: 'fixed'})]}>
      <Pressable
        accessibilityLabel="Close the menu"
        accessibilityRole="button"
        onPress={onClose}
        style={[a.absolute, a.inset_0, sheet && {backgroundColor: 'rgba(0, 0, 0, 0.35)'}]}
      />
      <View
        accessibilityRole="menu"
        accessibilityLabel={menu.label}
        style={[
          t.atoms.bg,
          a.overflow_hidden,
          sheet
            ? [a.absolute, a.left_0, a.right_0, a.bottom_0, a.pt_sm, {borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingBottom: insets.bottom + 8}]
            : [a.absolute, a.rounded_md, a.border, t.atoms.border_contrast_low, t.atoms.shadow_md, a.py_xs, {left, top, width: WIDTH}],
        ]}>
        {sheet && (
          <Text style={[a.px_lg, a.pb_xs, a.pt_xs, a.text_sm, a.font_semi_bold, t.atoms.text_contrast_medium]} numberOfLines={1}>
            {menu.label}
          </Text>
        )}
        {menu.items.map(item)}
        {sheet && (
          <View style={[a.px_lg, a.pt_sm]}>
            <Button label="Cancel" size="large" color="secondary" onPress={onClose}>
              <Text style={[a.text_md, a.font_semi_bold]}>Cancel</Text>
            </Button>
          </View>
        )}
      </View>
    </View>
  )
}

/** The "⋯" button that opens a menu under itself. */
export function MenuButton({label, items, size = 'small'}: {label: string; items: MenuItem[]; size?: 'tiny' | 'small'}) {
  const t = useTheme()
  const {open} = useMenu()
  const ref = useRef<any>(null)
  if (!items.length) return null
  return (
    <View ref={ref} collapsable={false}>
      <Button
        label={label}
        variant="ghost"
        color="secondary"
        size={size}
        shape="round"
        onPress={() => {
          const node = ref.current as any
          if (!node?.measureInWindow) return open({label, items})
          node.measureInWindow((x: number, y: number, width: number, height: number) => open({label, items, anchor: {x, y, width, height}}))
        }}>
        <ButtonIcon icon={More} size="md" />
      </Button>
      <View style={[a.sr_only]}>
        <Text style={t.atoms.text}>{label}</Text>
      </View>
    </View>
  )
}
