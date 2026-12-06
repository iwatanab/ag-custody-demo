/**
 * The phone tab bar, after Bluesky's `src/view/shell/bottom-bar/` (MIT, see
 * NOTICE.md): icon buttons on a hairline-topped bar, above the safe area. What
 * waits for the viewer's answer is counted on Home, unread conversations on
 * Chat and what is new on Notifications (docs/PRINCIPLES.md, 12).
 */
import {View} from 'react-native'
import {useSafeAreaInsets} from 'react-native-safe-area-context'
import {usePathname} from 'expo-router'

import {atoms as a, tokens, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {CountBadge} from '#/components/CountBadge'
import {Link} from '#/components/Link'
import {badgeLabel, useNavBadges} from '#/shell/badges'
import {BOTTOM_BAR_KEYS, navItems} from '#/shell/nav'
import {useShell} from '#/state/shell'
import {useStore} from '#/state/store'

export function BottomBar() {
  const t = useTheme()
  const store = useStore()
  const path = usePathname()
  const {bottom} = useSafeAreaInsets()
  const {setFooterHeight} = useShell()
  const badges = useNavBadges()
  const all = navItems(store.viewer)
  const items = BOTTOM_BAR_KEYS.map(k => all.find(i => i.key === k)!)
  return (
    <View
      role="navigation"
      onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}
      style={[
        a.absolute,
        a.bottom_0,
        a.left_0,
        a.right_0,
        a.flex_row,
        a.border_t,
        t.atoms.bg,
        t.atoms.border_contrast_low,
        {paddingLeft: tokens.space.sm, paddingRight: tokens.space.sm, paddingBottom: Math.max(bottom, 4)},
      ]}>
      {items.map(item => {
        const selected = item.match(path)
        const Icon = item.icon
        return (
          <Link
            key={item.key}
            to={item.href}
            label={badgeLabel(item.key, item.label, badges[item.key])}
            selected={selected}
            here={path === item.href}
            style={[a.flex_1, a.align_center, a.justify_center, {paddingTop: 13, paddingBottom: 4, height: 54}]}>
              {item.key === 'profile' ? (
                <View
                  style={[
                    a.rounded_full,
                    {padding: 1, borderWidth: 1.5, borderColor: selected ? t.atoms.text.color : 'transparent'},
                  ]}>
                  <Avatar image={store.profile(store.viewer)?.value.avatar} size={24} colorKey={store.viewer} name={store.displayName(store.viewer)} />
                </View>
              ) : (
                <View>
                  <Icon width={selected ? 29 : 28} filled={selected} style={selected ? t.atoms.text : t.atoms.text_contrast_medium} />
                  <CountBadge count={badges[item.key] ?? 0} place="tab" />
                </View>
              )}
          </Link>
        )
      })}
    </View>
  )
}
