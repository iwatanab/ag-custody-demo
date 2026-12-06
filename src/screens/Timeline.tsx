/**
 * When: every record of a scope and every record written about them, newest
 * first, under the month they were created. The scope is `?of=` a record, a
 * collection or an account; the signed-in account by default. Chips narrow
 * the list to one record type.
 */
import {useMemo, useState} from 'react'
import {Pressable, ScrollView, View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import * as Layout from '#/components/Layout'
import {Text} from '#/components/Typography'
import {RecordRow} from '#/hypercert/RecordRow'
import {TYPE_ORDER, typeName} from '#/lexicon'
import {timelineIn} from '#/lib/scope'
import {ScopeLine} from '#/screens/Locations'
import {ExploreViews} from '#/shell/ExploreViews'
import {useStore} from '#/state/store'

const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en', {month: 'long', year: 'numeric', timeZone: 'UTC'})

export function TimelineScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{of?: string}>()
  const target = params.of ? String(params.of) : store.viewer
  const [type, setType] = useState<string | null>(null)
  const months = useMemo(() => timelineIn(target, store), [target, store])
  const types = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of months) for (const r of m.records) counts.set(r.value.$type, (counts.get(r.value.$type) ?? 0) + 1)
    return [...counts.entries()].sort((x, y) => TYPE_ORDER.indexOf(x[0]) - TYPE_ORDER.indexOf(y[0]))
  }, [months])
  const shown = months.map(m => ({...m, records: type ? m.records.filter(r => r.value.$type === type) : m.records})).filter(m => m.records.length)
  const total = shown.reduce((n, m) => n + m.records.length, 0)

  const chip = (key: string | null, label: string) => {
    const selected = type === key
    return (
      <Pressable
        key={key ?? 'all'}
        accessibilityRole="radio"
        aria-checked={selected}
        accessibilityLabel={label}
        onPress={() => setType(selected ? null : key)}
        style={[a.rounded_full, a.border, {paddingHorizontal: 12, paddingVertical: 6}, selected ? {backgroundColor: t.palette.contrast_900, borderColor: t.palette.contrast_900} : t.atoms.border_contrast_low]}>
        <Text style={[a.text_sm, a.font_medium, selected ? t.atoms.text_inverted : t.atoms.text_contrast_high]}>{label}</Text>
      </Pressable>
    )
  }

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        {params.of ? <Layout.Header.BackButton /> : <Layout.Header.MenuButton />}
        <Layout.Header.Content>
          <Layout.Header.TitleText>By date</Layout.Header.TitleText>
          <Layout.Header.SubtitleText>{`${total} records`}</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <ExploreViews />
        <ScopeLine target={target} />
        <View style={[a.border_b, t.atoms.border_contrast_low, a.py_sm]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[gutters, a.gap_xs]} accessibilityRole="radiogroup" accessibilityLabel="Record type">
            {chip(null, 'All')}
            {types.map(([nsid, n]) => chip(nsid, `${typeName(nsid, n)} ${n}`))}
          </ScrollView>
        </View>
        {shown.map(m => (
          <View key={m.month}>
            <View style={[gutters, a.pt_lg, a.pb_xs, a.flex_row, a.align_baseline, a.gap_sm]}>
              <Text accessibilityRole="header" style={[a.text_lg, a.font_bold]}>
                {monthName(m.month)}
              </Text>
              <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{m.records.length}</Text>
            </View>
            {m.records.map((r, i) => (
              <RecordRow key={r.uri} record={r} first={i === 0} showType={!type} path={undefined} />
            ))}
          </View>
        ))}
        {shown.length === 0 && <Text style={[gutters, a.py_2xl, a.text_md, t.atoms.text_contrast_medium]}>No records here yet.</Text>}
      </Layout.Content>
    </Layout.Screen>
  )
}
