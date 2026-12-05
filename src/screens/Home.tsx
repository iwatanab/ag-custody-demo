/**
 * Home: the timeline (src/lib/feed.ts). What the accounts you follow wrote,
 * what anyone wrote about your records, and your own records, newest first,
 * with runs of records shown as one. What waits for your answer is counted at
 * the top.
 */
import {useMemo, useState} from 'react'
import {View} from 'react-native'
import {useRouter} from 'expo-router'

import {atoms as a, useBreakpoints, useGutters, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {ChevronRight, Plus, Search} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {Logo} from '#/components/Logo'
import {Text} from '#/components/Typography'
import {FeedItemView} from '#/hypercert/FeedCard'
import {unanswered} from '#/hypercert/Responses'
import {feedOf} from '#/lib/feed'
import {useStore} from '#/state/store'

const PAGE = 20

/** The count of records about yours that wait for an answer, one press from the answers. */
export function UnansweredLink() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const waiting = unanswered(store).length
  if (!waiting) return null
  return (
    <Link
      to="/notifications?show=unanswered"
      label={`${waiting} unanswered: records about yours that you can answer`}
      style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_sm, a.border_b, t.atoms.border_contrast_low]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <View style={[a.rounded_full, a.align_center, a.justify_center, {minWidth: 22, height: 22, paddingHorizontal: 6, backgroundColor: tones(t).primarySolid}]}>
        <Text style={[a.text_xs, a.font_bold, {color: t.palette.white}]}>{waiting}</Text>
      </View>
      <Text style={[a.text_md, a.flex_1]} numberOfLines={1}>
        <Text style={[a.text_md, a.font_semi_bold]}>Unanswered</Text>
        <Text style={[a.text_md, t.atoms.text_contrast_medium]}> · records about yours</Text>
      </Text>
      <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />
    </Link>
  )
}

/** Bluesky's "What's up?" box on wider screens: the way to write, where reading starts. */
function ComposePrompt() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  return (
    <Link
      to="/new"
      label="New record"
      style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_md, a.border_b, t.atoms.border_contrast_low]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <Avatar image={store.profile(store.viewer)?.value.avatar} size={42} colorKey={store.viewer} name={store.displayName(store.viewer)} />
      <Text style={[a.flex_1, a.text_lg, t.atoms.text_contrast_medium]}>Write a record…</Text>
      <Plus size="md" style={t.atoms.text_contrast_medium} />
    </Link>
  )
}

export function HomeScreen() {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const gutters = useGutters([0, 'base'])
  const {gtMobile} = useBreakpoints()
  const items = useMemo(() => feedOf(store), [store])
  const [limit, setLimit] = useState(PAGE)

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          {gtMobile ? (
            <Layout.Header.TitleText>Home</Layout.Header.TitleText>
          ) : (
            <View style={[a.align_center]} accessibilityRole="header" accessibilityLabel="Home">
              <Logo size={22} />
            </View>
          )}
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        {gtMobile ? <ComposePrompt /> : null}
        <UnansweredLink />
        {items.slice(0, limit).map((item, i) => (
          <FeedItemView key={item.key} item={item} first={i === 0} />
        ))}
        {items.length > limit ? (
          <View style={[gutters, a.py_lg, a.border_t, t.atoms.border_contrast_low]}>
            <Button label="Show older records" size="large" color="secondary" onPress={() => setLimit(n => n + PAGE)}>
              <ButtonText>Show older records</ButtonText>
            </Button>
          </View>
        ) : null}
        {items.length === 0 ? (
          <View style={[gutters, a.py_2xl, a.gap_md]}>
            <Text style={[a.text_xl, a.font_bold]}>Nothing here yet</Text>
            <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>
              Your timeline shows the records of the accounts you follow, the records anyone writes about yours, and your own.
            </Text>
            <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
              <Button label="Find accounts to follow" size="small" color="secondary" onPress={() => router.push('/search' as never)}>
                <ButtonIcon icon={Search} />
                <ButtonText>Find accounts</ButtonText>
              </Button>
              <Button label="New record" size="small" color="primary" onPress={() => router.push('/new' as never)}>
                <ButtonIcon icon={Plus} />
                <ButtonText>New record</ButtonText>
              </Button>
            </View>
          </View>
        ) : null}
      </Layout.Content>
    </Layout.Screen>
  )
}
