/**
 * A record, addressed as its AT-URI is: `/at/{repo}/{collection}/{rkey}`.
 * The collection picks the layout.
 */
import {View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import * as Layout from '#/components/Layout'
import {Text} from '#/components/Typography'
import {ActivityClaimView} from '#/hypercert/ActivityClaimView'
import {CollectionView} from '#/hypercert/CollectionView'
import {GenericRecordView} from '#/hypercert/GenericRecordView'
import {typeName} from '#/lexicon'
import {useStore} from '#/state/store'
import {AccountScreen} from '#/screens/Account'

export function RecordScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{repo: string; collection: string; rkey: string}>()
  const repo = decodeURIComponent(String(params.repo))
  const collection = String(params.collection)
  const rkey = decodeURIComponent(String(params.rkey))
  const uri = `at://${repo}/${collection}/${rkey}`
  const record = store.get(uri)

  // A profile record is the account it belongs to.
  if (record && collection === 'app.certified.actor.profile') return <AccountScreen did={repo} />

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
