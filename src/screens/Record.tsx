/**
 * A record, addressed as its AT-URI is: `/at/{repo}/{collection}/{rkey}`,
 * with `?cid=` for one version of it. The collection picks the layout. A
 * profile record is the account it belongs to, so its current version opens
 * as the account.
 */
import {View} from 'react-native'
import {Redirect, useLocalSearchParams} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {History} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {InlineLink} from '#/components/Link'
import {Text} from '#/components/Typography'
import {ActivityClaimView} from '#/hypercert/ActivityClaimView'
import {CollectionView} from '#/hypercert/CollectionView'
import {GenericRecordView} from '#/hypercert/GenericRecordView'
import {typeName} from '#/lexicon'
import {routes} from '#/lib/routes'
import {useStore} from '#/state/store'

export function RecordScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{repo: string; collection: string; rkey: string; cid?: string}>()
  const repo = decodeURIComponent(String(params.repo))
  const collection = String(params.collection)
  const rkey = decodeURIComponent(String(params.rkey))
  const uri = `at://${repo}/${collection}/${rkey}`
  const current = store.get(uri)
  const cid = params.cid ? String(params.cid) : undefined
  // `?cid=` asks for one version: the current one, or an earlier one the
  // repo's history keeps.
  const record = cid ? store.version(uri, cid) : current
  const earlier = !!record && record.cid !== current?.cid

  // A profile record is the account it belongs to.
  if (record && !earlier && collection === 'app.certified.actor.profile') return <Redirect href={routes.account(repo)} />

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>{typeName(collection)}</Layout.Header.TitleText>
          <Layout.Header.SubtitleText>@{store.handle(repo)}</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        {earlier && (
          <View style={[gutters, a.py_md, a.flex_row, a.gap_sm, a.border_b, t.atoms.border_contrast_low, t.atoms.bg_contrast_25]}>
            <History size="md" style={t.atoms.text_contrast_medium} />
            <Text style={[a.flex_1, a.text_sm, a.leading_snug]}>
              {current ? 'An earlier version of this record. It has been updated since; ' : 'This record has been deleted. This is the last version; '}
              strong references pinned to CID <Text mono style={[a.text_xs]}>{record!.cid.slice(0, 12)}…</Text> still point here.
              {current ? (
                <>
                  {' '}
                  <InlineLink to={routes.record(uri)}>See the current version</InlineLink>.
                </>
              ) : null}
            </Text>
          </View>
        )}
        {!record ? (
          <View style={[gutters, a.py_2xl, a.gap_sm]}>
            <Text style={[a.text_lg, a.font_semi_bold]}>Record not found</Text>
            <Text mono selectable style={[a.text_sm, t.atoms.text_contrast_medium]}>
              {uri}
            </Text>
          </View>
        ) : collection === 'org.hypercerts.claim.activity' ? (
          <ActivityClaimView record={record} />
        ) : collection === 'org.hypercerts.collection' ? (
          <CollectionView record={record} />
        ) : (
          <GenericRecordView record={record} />
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
