/**
 * The home screen: every activity claim, newest first, each placed on one
 * shared time scale. Work scope tags filter the list.
 */
import {useMemo, useState} from 'react'
import {Pressable, ScrollView, View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import * as Layout from '#/components/Layout'
import {Text} from '#/components/Typography'
import {ActivityClaimItem} from '#/hypercert/ActivityClaimItem'
import {scopeTags} from '#/hypercert/WorkScope'
import {typeName} from '#/lexicon'
import {spanOf} from '#/lib/format'
import {useStore} from '#/state/store'

function FilterChip({label, selected, onPress}: {label: string; selected: boolean; onPress: () => void}) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{selected}}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        a.rounded_full,
        a.border,
        {paddingHorizontal: 12, paddingVertical: 6},
        selected ? {backgroundColor: t.palette.contrast_900, borderColor: t.palette.contrast_900} : t.atoms.border_contrast_low,
      ]}>
      <Text style={[a.text_sm, a.font_medium, selected ? t.atoms.text_inverted : t.atoms.text_contrast_high]}>{label}</Text>
    </Pressable>
  )
}

export function ActivityClaimsScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const [tag, setTag] = useState<string | null>(null)
  const all = store.list('org.hypercerts.claim.activity')
  const tags = store.list('org.hypercerts.workscope.tag')
  const claims = useMemo(
    () => (tag ? all.filter(r => scopeTags(r.value.workScope, store).tags.some(x => x.uri === tag)) : all),
    [all, tag, store],
  )
  const span = useMemo(() => {
    const s = spanOf(all.map(r => r.value))
    if (!s) return undefined
    const y0 = new Date(s.min).getUTCFullYear()
    const y1 = new Date(s.max).getUTCFullYear()
    return {min: Date.UTC(y0, 0, 1), max: Date.UTC(y1 + 1, 0, 1)}
  }, [all])

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>{typeName('org.hypercerts.claim.activity', 2)}</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[a.border_b, t.atoms.border_contrast_low, a.py_md]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[gutters, a.gap_xs]}>
            <FilterChip label="All" selected={!tag} onPress={() => setTag(null)} />
            {tags.map(x => (
              <FilterChip key={x.uri} label={x.value.name} selected={tag === x.uri} onPress={() => setTag(tag === x.uri ? null : x.uri)} />
            ))}
          </ScrollView>
        </View>
        <View style={[gutters, a.pt_md]}>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {claims.length} {typeName('org.hypercerts.claim.activity', claims.length).toLowerCase()}
            {tag ? ` with this work scope tag` : ''}, newest first
          </Text>
        </View>
        {claims.map((r, i) => (
          <ActivityClaimItem key={r.uri} record={r} span={span} first={i === 0} />
        ))}
      </Layout.Content>
    </Layout.Screen>
  )
}
