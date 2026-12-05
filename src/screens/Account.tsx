/**
 * An account and its repo, after Bluesky's profile screen: banner, avatar,
 * name and handle from `app.certified.actor.profile`, the organization record
 * if there is one, then one tab per collection the repo holds.
 */
import {useMemo, useState} from 'react'
import {View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {BlobImage, imageOf} from '#/components/BlobImage'
import {Globe} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {MapPreview} from '#/components/Map'
import {locationShapes} from '#/hypercert/Geometry'
import {Stats, useScopeStats} from '#/hypercert/Stats'
import {TabBar} from '#/components/TabBar'
import {H1, Text} from '#/components/Typography'
import {ActivityClaimItem} from '#/hypercert/ActivityClaimItem'
import {Pill} from '#/hypercert/Pills'
import {RecordRow} from '#/hypercert/RecordRow'
import {ExternalUri} from '#/hypercert/Value'
import {propertyName, TYPE_ORDER, typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {formatDate, spanOf} from '#/lib/format'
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
  const profile = store.profile(did)?.value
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
  const {collection: wanted} = useLocalSearchParams<{collection?: string}>()
  const [tab, setTab] = useState<string | undefined>(wanted ? String(wanted) : undefined)
  const selected = tab && groups.some(g => g[0] === tab) ? tab : groups[0]?.[0]
  const list = groups.find(g => g[0] === selected)?.[1] ?? []
  const span = useMemo(() => {
    const s = spanOf(list.map(r => r.value))
    return s && {min: Date.UTC(new Date(s.min).getUTCFullYear(), 0, 1), max: Date.UTC(new Date(s.max).getUTCFullYear() + 1, 0, 1)}
  }, [list])
  const banner = imageOf(profile?.banner)
  const scope = useScopeStats(did)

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
          <View style={[{marginTop: -48}]}>
            <View style={[a.rounded_full, {padding: 2, alignSelf: 'flex-start', backgroundColor: t.atoms.bg.backgroundColor}]}>
              <Avatar image={profile?.avatar} size={90} colorKey={did} name={store.displayName(did)} />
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
            <MapPreview shapes={locationShapes(scope.locations)} height={220} to={`/locations?of=${encodeURIComponent(did)}`} />
          </View>
        )}
        {groups.length > 0 && (
          <>
            <TabBar
              tabs={groups.map(([c, rs]) => ({key: c, label: typeName(c, rs.length), count: rs.length}))}
              selected={selected ?? ''}
              onSelect={setTab}
            />
            {list.map((r, i) =>
              selected === 'org.hypercerts.claim.activity' ? (
                <ActivityClaimItem key={r.uri} record={r} span={span} first={i === 0} />
              ) : (
                <RecordRow key={r.uri} record={r} first={i === 0} showType={false} />
              ),
            )}
          </>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
