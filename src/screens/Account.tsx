/**
 * An account as anyone finds it (docs/PRINCIPLES.md, 4, 6 and 7): who it is
 * (banner, avatar, name and handle from `app.certified.actor.profile`, the
 * organization record if there is one, its DID), Follow (or Edit profile
 * for the signed-in account), what its repo sums to, then three tabs. Work:
 * every piece of work it is tied to, as Home shows yours. About: what others
 * wrote about it and its records, by who wrote it, with its answers; what
 * only uses its records is counted apart. All records: its repo, narrowed by
 * type. The same profile for every account.
 */
import {useMemo, useState} from 'react'
import {ScrollView, View} from 'react-native'
import {useLocalSearchParams, useRouter} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {BlobImage, imageOf} from '#/components/BlobImage'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {FilterChip} from '#/components/FilterChip'
import {Chat, Globe, Pencil} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {MapPreview} from '#/components/Map'
import {TabBar} from '#/components/TabBar'
import {H1, Text} from '#/components/Typography'
import {AboutList} from '#/hypercert/AboutList'
import {FollowButton} from '#/hypercert/FollowButton'
import {Pill} from '#/hypercert/Pills'
import {RecordRow} from '#/hypercert/RecordRow'
import {Stats, useScopeStats} from '#/hypercert/Stats'
import {ExternalUri} from '#/hypercert/Value'
import {WorkList} from '#/hypercert/WorkCard'
import {propertyName, TYPE_ORDER, typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {formatDate} from '#/lib/format'
import {locationShapes} from '#/lib/geometry'
import {workOf, writtenAbout} from '#/lib/involvement'
import {routes} from '#/lib/routes'
import {useStore} from '#/state/store'

export function AccountRoute() {
  const params = useLocalSearchParams<{repo: string}>()
  return <AccountScreen did={decodeURIComponent(String(params.repo))} />
}

export function AccountScreen({did}: {did: string}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const records = store.repo(did)
  const profileRecord = store.profile(did)
  const profile = profileRecord?.value
  const org = store.get(`at://${did}/app.certified.actor.organization/self`)?.value
  const followers = store.backlinks(did).filter(l => l.record.value.$type === 'app.certified.graph.follow').length
  const following = records.filter(r => r.value.$type === 'app.certified.graph.follow').length

  const groups = useMemo(() => {
    const by = new Map<string, AtRecord[]>()
    for (const r of records) {
      const c = parseAtUri(r.uri).collection
      if (!by.has(c)) by.set(c, [])
      by.get(c)!.push(r)
    }
    const order = (c: string) => (TYPE_ORDER.indexOf(c) < 0 ? 999 : TYPE_ORDER.indexOf(c))
    return [...by.entries()].sort((x, y) => order(x[0]) - order(y[0]))
  }, [records])
  const router = useRouter()
  const work = useMemo(() => workOf(did, store), [did, store])
  const about = useMemo(() => writtenAbout(did, store), [did, store])
  const aboutCount = about.about.reduce((n, g) => n + g.records.length, 0)
  const {collection: wanted, tab: linked} = useLocalSearchParams<{collection?: string; tab?: string}>()
  // A tab can be linked to (?tab=work|about|records); a type to narrow All records to (?collection=).
  const initial = wanted ? 'records' : linked === 'work' || linked === 'about' || linked === 'records' ? linked : work.length ? 'work' : 'records'
  const [tab, setTab] = useState(initial)
  const select = (key: string) => {
    setTab(key)
    router.setParams({tab: key} as never)
  }
  const [type, setType] = useState<string | null>(wanted ? String(wanted) : null)
  const list = type ? (groups.find(g => g[0] === type)?.[1] ?? []) : records
  const banner = imageOf(profile?.banner)
  const scope = useScopeStats(did)
  const own = did === store.viewer
  const name = own ? 'you' : store.displayName(did)
  const tabs = [
    ...(work.length ? [{key: 'work', label: 'Work', count: work.length}] : []),
    ...(aboutCount || about.uses.length ? [{key: 'about', label: 'About', count: aboutCount}] : []),
    {key: 'records', label: 'All records', count: records.length},
  ]

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>{store.displayName(did)}</Layout.Header.TitleText>
          <Layout.Header.SubtitleText>{records.length} records</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[a.w_full, {aspectRatio: 3}, t.atoms.bg_contrast_25]}>
          {banner ? <BlobImage image={banner} style={{width: '100%', height: '100%'}} /> : null}
        </View>
        <View style={[gutters, a.pb_lg, a.gap_sm]}>
          <View style={[a.flex_row, a.justify_between, a.align_end, {marginTop: -48}]}>
            <View style={[a.rounded_full, {padding: 2, alignSelf: 'flex-start', backgroundColor: t.atoms.bg.backgroundColor}]}>
              <Avatar image={profile?.avatar} size={90} colorKey={did} name={store.displayName(did)} />
            </View>
            <View style={[a.pb_xs]}>
              {own ? (
                <Button
                  label={profileRecord ? 'Edit profile' : 'New profile'}
                  size="small"
                  color="secondary"
                  onPress={() => router.push(profileRecord ? routes.edit(profileRecord.uri) : routes.composeType('app.certified.actor.profile'))}>
                  <ButtonIcon icon={Pencil} />
                  <ButtonText>{profileRecord ? 'Edit profile' : 'New profile'}</ButtonText>
                </Button>
              ) : (
                <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                  <Button
                    label={`Message ${store.displayName(did)}`}
                    size="small"
                    color="secondary"
                    shape="round"
                    onPress={() => router.push(routes.newChat({to: did}))}>
                    <ButtonIcon icon={Chat} />
                  </Button>
                  <FollowButton did={did} />
                </View>
              )}
            </View>
          </View>
          <View style={[a.gap_2xs, a.pt_xs]}>
            <H1 style={[a.text_3xl, a.font_bold, a.leading_tight]}>{store.displayName(did)}</H1>
            <Text style={[a.text_md, t.atoms.text_contrast_medium]}>
              @{store.handle(did)}
              {profile?.pronouns ? ` · ${profile.pronouns}` : ''}
            </Text>
          </View>
          <View style={[a.flex_row, a.gap_md, a.pt_xs]}>
            <Text style={[a.text_md]}>
              <Text style={[a.text_md, a.font_semi_bold]}>{followers}</Text>
              <Text style={[a.text_md, t.atoms.text_contrast_medium]}> {followers === 1 ? 'follower' : 'followers'}</Text>
            </Text>
            <Text style={[a.text_md]}>
              <Text style={[a.text_md, a.font_semi_bold]}>{following}</Text>
              <Text style={[a.text_md, t.atoms.text_contrast_medium]}> following</Text>
            </Text>
          </View>
          {profile?.description ? <Text style={[a.text_md, a.leading_snug, a.pt_xs]}>{profile.description}</Text> : null}
          {profile?.website ? <ExternalUri uri={profile.website} /> : null}
          {org && (
            <View style={[a.mt_sm, a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_low, a.gap_sm]}>
              <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}>{typeName('app.certified.actor.organization')}</Text>
              {org.legalName ? <Text style={[a.text_md, a.font_semi_bold]}>{org.legalName}</Text> : null}
              <View style={[a.flex_row, a.flex_wrap, a.gap_xs, a.align_center]}>
                {(org.organizationType ?? []).map((x: string) => (
                  <Pill key={x} label={x} />
                ))}
                {org.foundedDate ? (
                  <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                    {propertyName('foundedDate')} {formatDate(org.foundedDate)}
                  </Text>
                ) : null}
              </View>
              {(org.urls ?? []).map((u: {url: string; label?: string}) => (
                <View key={u.url} style={[a.flex_row, a.align_center, a.gap_xs]}>
                  {u.label ? <Text style={[a.text_sm, a.font_medium]}>{u.label}</Text> : null}
                  <ExternalUri uri={u.url} />
                </View>
              ))}
            </View>
          )}
          <View style={[a.flex_row, a.align_center, a.gap_xs, a.pt_xs]}>
            <Globe size="xs" style={t.atoms.text_contrast_low} />
            <Text mono selectable style={[a.text_xs, t.atoms.text_contrast_medium]}>
              {did}
            </Text>
          </View>
        </View>
        <Stats stats={scope.stats} />
        {scope.locations.length > 0 && (
          <View style={[gutters, a.pb_lg]}>
            <MapPreview shapes={locationShapes(scope.locations)} height={220} to={routes.map({of: did})} />
          </View>
        )}
        <TabBar tabs={tabs} selected={tabs.some(x => x.key === tab) ? tab : tabs[0].key} onSelect={select} />
        {tab === 'work' && work.length ? (
          <>
            <Text style={[gutters, a.pt_md, a.pb_sm, a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
              {own
                ? 'The work you are tied to, the most recently active first, each saying how.'
                : `The work ${name} is tied to, the most recently active first, each saying how. Its Home shows the same list.`}
            </Text>
            <WorkList owner={did} work={work} />
          </>
        ) : null}
        {tab === 'about' ? <AboutList did={did} about={about} /> : null}
        {tab === 'records' || !tabs.some(x => x.key === tab) ? (
          <>
            {groups.length > 1 ? (
              <View style={[a.border_b, t.atoms.border_contrast_low, a.py_md]}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[gutters, a.gap_xs]}
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Record type">
                  <FilterChip role="radio" label={`All ${records.length}`} selected={!type} onPress={() => setType(null)} />
                  {groups.map(([c, rs]) => (
                    <FilterChip key={c} role="radio" label={`${typeName(c, rs.length)} ${rs.length}`} selected={type === c} onPress={() => setType(type === c ? null : c)} />
                  ))}
                </ScrollView>
              </View>
            ) : null}
            {list.map((r, i) => (
              <RecordRow key={r.uri} record={r} first={i === 0} showType={!type} />
            ))}
            {records.length === 0 ? (
              <Text style={[gutters, a.py_2xl, a.text_md, t.atoms.text_contrast_medium]}>This repo holds no records yet.</Text>
            ) : null}
          </>
        ) : null}
      </Layout.Content>
    </Layout.Screen>
  )
}
