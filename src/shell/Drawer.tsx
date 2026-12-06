/**
 * The phone drawer, after Bluesky's `src/view/shell/Drawer.tsx` and the web
 * drawer layout in `src/view/shell/index.web.tsx` (MIT, see NOTICE.md).
 */
import {Pressable, ScrollView, View} from 'react-native'
import {useSafeAreaInsets} from 'react-native-safe-area-context'
import {usePathname} from 'expo-router'

import {atoms as a, select, useAlf, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Divider} from '#/components/Divider'
import {Link} from '#/components/Link'
import {Logo} from '#/components/Logo'
import {Text} from '#/components/Typography'
import {useWaitingCount, waitingLabel} from '#/hypercert/Responses'
import {badgeText, navItems} from '#/shell/nav'
import {useShell} from '#/shell/context'
import {useStore} from '#/state/store'

export function Drawer() {
  const t = useTheme()
  const {themeName} = useAlf()
  const {drawerOpen, setDrawerOpen} = useShell()
  const store = useStore()
  const path = usePathname()
  const insets = useSafeAreaInsets()
  const waiting = useWaitingCount()
  if (!drawerOpen) return null
  const did = store.viewer
  return (
    <View
      style={[
        a.absolute,
        a.inset_0,
        a.z_50,
        web({position: 'fixed'}),
        a.fade_in,
        {backgroundColor: select(themeName, {light: 'rgba(0, 57, 117, 0.1)', dim: 'rgba(10, 13, 16, 0.8)', dark: 'rgba(1, 82, 168, 0.1)'})},
      ]}>
      <Pressable accessibilityLabel="Close menu" accessibilityRole="button" style={[a.absolute, a.inset_0]} onPress={() => setDrawerOpen(false)} />
      <View
        style={[a.h_full, t.atoms.bg, a.border_r, t.atoms.border_contrast_low, a.slide_in_left, {width: '80%', maxWidth: 330}]}>
        <ScrollView contentContainerStyle={[a.px_xl, {paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20}]}>
          <Link to={`/at/${did}`} label={store.displayName(did)} onNavigate={() => setDrawerOpen(false)} style={[a.gap_sm, a.pb_lg]}>
              <Avatar image={store.profile(did)?.value.avatar} size={52} colorKey={did} name={store.displayName(did)} />
              <View>
                <Text style={[a.text_xl, a.font_bold, a.leading_tight]}>{store.displayName(did)}</Text>
                <Text style={[a.text_md, t.atoms.text_contrast_medium]}>@{store.handle(did)}</Text>
              </View>
          </Link>
          <Divider style={[a.mb_sm]} />
          {navItems(did).map(item => {
            const selected = item.match(path)
            const Icon = item.icon
            return (
              <Link
                key={item.key}
                to={item.href}
                label={item.key === 'home' ? waitingLabel(item.label, waiting) : item.label}
                selected={selected}
                onNavigate={() => setDrawerOpen(false)}
                style={[a.flex_row, a.align_center, a.gap_md, {paddingVertical: 10}]}>
                <Icon size="lg" filled={selected} style={t.atoms.text} />
                <Text style={[a.text_xl, selected ? a.font_bold : a.font_normal]}>{item.label}</Text>
                {item.key === 'home' && waiting > 0 && (
                  <View style={[a.rounded_full, a.px_sm, {backgroundColor: tones(t).primarySolid, paddingVertical: 1}]}>
                    <Text style={[a.text_xs, a.font_bold, {color: t.palette.white}]}>{badgeText(waiting)}</Text>
                  </View>
                )}
              </Link>
            )
          })}
          <Divider style={[a.mt_lg, a.mb_lg]} />
          <Logo size={22} />
        </ScrollView>
      </View>
    </View>
  )
}
