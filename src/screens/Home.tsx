/**
 * Home: yours (docs/PRINCIPLES.md, 4, 9 and 12). What waits for your answer
 * comes first. Then every piece of work you are tied to (you wrote it,
 * contributed to it, wrote about it, gathered it, funded it or follow it), the
 * most recently active first, each saying how you are tied to it and what
 * was last written about it. Every account gets this same Home; only its
 * ties differ. Everything about your records, in date order, is Explore's
 * By date view of you.
 */
import {useMemo} from 'react'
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
import {H2, Text} from '#/components/Typography'
import {NeedsYou} from '#/hypercert/Answers'
import {WorkList} from '#/hypercert/WorkCard'
import {workOf} from '#/lib/involvement'
import {routes} from '#/lib/routes'
import {useStore} from '#/state/store'

/** Bluesky's "What's up?" box on wider screens: the way to write, where reading starts. */
function ComposePrompt() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  return (
    <Link
      to={routes.compose()}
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
  const work = useMemo(() => workOf(store.viewer, store), [store])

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
        <NeedsYou />
        <View style={[gutters, a.pt_lg, a.pb_sm, a.gap_2xs]}>
          <View style={[a.flex_row, a.align_baseline, a.gap_xs]}>
            <H2 style={[a.text_lg, a.font_semi_bold, a.leading_tight]}>Your work</H2>
            <Text style={[a.text_md, t.atoms.text_contrast_medium]}>{work.length}</Text>
          </View>
          <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>The work you are tied to, the most recently active first, each saying how.</Text>
        </View>
        <WorkList
          owner={store.viewer}
          work={work}
          empty={
            <View style={[gutters, a.py_2xl, a.gap_md]}>
              <Text style={[a.text_xl, a.font_bold]}>No work yet</Text>
              <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>
                Work comes here when you record it, contribute to it, write about it, gather it, fund it or follow it.
              </Text>
              <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
                <Button label="New record" size="small" color="primary" onPress={() => router.push(routes.compose())}>
                  <ButtonIcon icon={Plus} />
                  <ButtonText>New record</ButtonText>
                </Button>
                <Button label="Explore the network" size="small" color="secondary" onPress={() => router.push(routes.search())}>
                  <ButtonIcon icon={Search} />
                  <ButtonText>Explore</ButtonText>
                </Button>
              </View>
            </View>
          }
        />
        {work.length > 0 ? (
          <Link
            to={routes.byDate({of: store.viewer})}
            label="Everything about your records, by date"
            style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_sm, a.border_t, t.atoms.border_contrast_low]}
            hoverStyle={t.atoms.bg_contrast_25}>
            <Text style={[a.flex_1, a.text_md, {color: tones(t).link}]}>Everything about your records, by date</Text>
            <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />
          </Link>
        ) : null}
      </Layout.Content>
    </Layout.Screen>
  )
}
