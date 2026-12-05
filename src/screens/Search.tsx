/**
 * Search across every record's text properties, with results grouped by
 * record type in documentation order.
 */
import {useMemo, useState} from 'react'
import {View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Search as SearchIcon, typeIcon} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {TextField} from '#/components/TextField'
import {Text} from '#/components/Typography'
import {ActivityClaimItem} from '#/hypercert/ActivityClaimItem'
import {RecordRow} from '#/hypercert/RecordRow'
import {Section} from '#/hypercert/Section'
import {TYPE_ORDER, typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {matches} from '#/lib/search'
import {useStore} from '#/state/store'

export function SearchScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{q?: string}>()
  const [q, setQ] = useState(String(params.q ?? ''))
  const groups = useMemo(() => {
    if (q.trim().length < 2) return []
    const by = new Map<string, AtRecord[]>()
    for (const r of store.records) {
      if (!matches(r.value, q, store.displayName(parseAtUri(r.uri).repo))) continue
      const c = parseAtUri(r.uri).collection
      if (!by.has(c)) by.set(c, [])
      by.get(c)!.push(r)
    }
    const order = (c: string) => (TYPE_ORDER.indexOf(c) < 0 ? 999 : TYPE_ORDER.indexOf(c))
    return [...by.entries()].sort((x, y) => order(x[0]) - order(y[0]))
  }, [q, store])
  const total = groups.reduce((s, g) => s + g[1].length, 0)

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Search</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[gutters, a.py_md, a.gap_sm]}>
          <TextField label="Search records" icon={SearchIcon} placeholder="Search records" value={q} onChangeText={setQ} autoFocus returnKeyType="search" />
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {q.trim().length < 2
              ? 'Searches the text of every record: titles, descriptions, metrics, summaries, names and notes.'
              : `${total} records`}
          </Text>
        </View>
        {groups.map(([c, rs]) => (
          <Section key={c} title={typeName(c, rs.length)} count={rs.length} icon={typeIcon(c)} flush>
            <View>
              {rs.map((r, i) =>
                c === 'org.hypercerts.claim.activity' ? (
                  <ActivityClaimItem key={r.uri} record={r} first={i === 0} />
                ) : (
                  <RecordRow key={r.uri} record={r} first={i === 0} showType={false} />
                ),
              )}
            </View>
          </Section>
        ))}
      </Layout.Content>
    </Layout.Screen>
  )
}
