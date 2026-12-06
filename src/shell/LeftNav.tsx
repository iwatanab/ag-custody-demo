/**
 * The desktop and tablet navigation, after Bluesky's
 * `src/view/shell/desktop/LeftNav.tsx` (MIT, see NOTICE.md): fixed to the left
 * of the center column, 240px wide, or 80px with icons only at tablet widths.
 */
import {ScrollView, View} from 'react-native'
import {useSafeAreaInsets} from 'react-native-safe-area-context'
import {usePathname, useRouter} from 'expo-router'

import {atoms as a, tokens, useLayoutBreakpoints, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Plus} from '#/components/icons'
import {APP_NAME, Logo, LogoMark} from '#/components/Logo'
import {Link} from '#/components/Link'
import {
  CENTER_COLUMN_OFFSET,
  CENTER_COLUMN_WIDTH,
  LEFT_NAV_MINIMAL_WIDTH,
  LEFT_NAV_STANDARD_WIDTH,
} from '#/components/Layout/const'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {typeName} from '#/lexicon'
import {badgeText, DRAWER_ONLY, navItems, type NavItem as Item} from '#/shell/nav'
import {useWaitingCount, waitingLabel} from '#/hypercert/Responses'
import {useStore} from '#/state/store'

/** A count on a nav icon, as Bluesky draws it: a number in a primary pill. */
export function NavBadge({count, minimal}: {count: number; minimal?: boolean}) {
  const t = useTheme()
  if (!count) return null
  return (
    <View
      style={[
        a.absolute,
        a.rounded_full,
        a.align_center,
        a.justify_center,
        {top: -5, left: 14, minWidth: 18, height: 18, paddingHorizontal: 4, backgroundColor: tones(t).primarySolid},
      ]}>
      <Text style={[a.text_2xs, a.font_bold, {color: t.palette.white, lineHeight: 13}]}>{badgeText(count)}</Text>
    </View>
  )
}

function NavItem({item, minimal, count = 0}: {item: Item; minimal: boolean; count?: number}) {
  const t = useTheme()
  const path = usePathname()
  const selected = item.match(path)
  const Icon = item.icon
  return (
    <Link
      to={item.href}
      label={item.key === 'home' ? waitingLabel(item.label, count) : item.label}
      selected={selected}
      here={path === item.href}
      style={[a.flex_row, a.align_center, a.p_md, a.rounded_full, a.gap_sm]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <View style={[a.align_center, a.justify_center, {width: 24, height: 24}]}>
        <Icon width={28} filled={selected} style={t.atoms.text} />
        <NavBadge count={count} minimal={minimal} />
      </View>
      {!minimal && <Text style={[a.text_xl, selected ? a.font_bold : a.font_normal]}>{item.label}</Text>}
    </Link>
  )
}

function ProfileCard({minimal}: {minimal: boolean}) {
  const t = useTheme()
  const store = useStore()
  const did = store.viewer
  const profile = store.profile(did)?.value
  return (
    <Link
      to={`/at/${did}`}
      label={`${typeName('app.certified.actor.profile')}: ${store.displayName(did)}`}
      style={[a.flex_row, a.align_center, a.gap_sm, a.pb_lg, a.pt_xs, !minimal && a.pl_xs]}>
        <Avatar image={profile?.avatar} size={48} colorKey={did} name={store.displayName(did)} />
        {!minimal && (
          <View style={[a.flex_1]}>
            <Text style={[a.font_bold, a.text_sm, a.leading_snug]} numberOfLines={1}>
              {store.displayName(did)}
            </Text>
            <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]} numberOfLines={1}>
              @{store.handle(did)}
            </Text>
          </View>
        )}
    </Link>
  )
}

function CreateButton({minimal}: {minimal: boolean}) {
  const router = useRouter()
  const label = 'New record'
  return (
    <View style={[a.flex_row, a.pl_md, a.pt_xl]}>
      <Button
        label={label}
        size="large"
        variant="solid"
        color="primary"
        shape={minimal ? 'round' : 'default'}
        onPress={() => router.push('/new')}>
        <ButtonIcon icon={Plus} size={minimal ? 'lg' : 'sm'} />
        {!minimal && <ButtonText>{label}</ButtonText>}
      </Button>
    </View>
  )
}

export function LeftNav() {
  const store = useStore()
  const insets = useSafeAreaInsets()
  const {leftNavMinimal, centerColumnOffset} = useLayoutBreakpoints()
  const waiting = useWaitingCount()
  const items = navItems(store.viewer).filter(i => !DRAWER_ONLY.includes(i.key))
  const content = (
    <>
      <Link to="/" label={`${APP_NAME}, home`} style={[a.pb_lg, a.pt_xs, !leftNavMinimal && a.pl_sm, a.self_start]}>
        {leftNavMinimal ? <LogoMark size={30} /> : <Logo size={26} />}
      </Link>
      <ProfileCard minimal={leftNavMinimal} />
      {items.map(item => (
        <NavItem key={item.key} item={item} minimal={leftNavMinimal} count={item.key === 'home' ? waiting : 0} />
      ))}
      <CreateButton minimal={leftNavMinimal} />
    </>
  )
  if (!IS_WEB) {
    return (
      <View style={[{width: leftNavMinimal ? LEFT_NAV_MINIMAL_WIDTH : LEFT_NAV_STANDARD_WIDTH}, leftNavMinimal && a.align_center]}>
        <ScrollView
          contentContainerStyle={[a.p_lg, {paddingTop: insets.top + tokens.space.lg, paddingBottom: insets.bottom + tokens.space.lg}]}
          showsVerticalScrollIndicator={false}>
          {content}
        </ScrollView>
      </View>
    )
  }
  return (
    <View
      role="navigation"
      style={[
        a.fixed,
        a.top_0,
        a.p_lg,
        {left: '50%', width: LEFT_NAV_STANDARD_WIDTH},
        leftNavMinimal && [{width: LEFT_NAV_MINIMAL_WIDTH}, a.h_full, a.align_center, web(a.overflow_x_hidden)],
        web({maxHeight: '100vh', overflowY: 'auto', scrollbarWidth: 'thin'}),
        {
          transform: [
            {translateX: -(CENTER_COLUMN_WIDTH / 2) + (centerColumnOffset ? CENTER_COLUMN_OFFSET : 0)},
            {translateX: '-100%'},
          ],
        },
      ]}>
      {content}
    </View>
  )
}
