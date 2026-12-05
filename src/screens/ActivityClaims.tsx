/**
 * The home screen: the signed-in account's activity claims, and claims by
 * others that name it as a contributor, newest first, each placed on one
 * shared time scale. The work scope tags those claims use filter the list.
 */
import {useMemo, useState} from 'react'
import {Pressable, ScrollView, View} from 'react-native'
import {useRouter} from 'expo-router'

import {atoms as a, useBreakpoints, useGutters, useTheme} from '#/alf'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Plus} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {Logo} from '#/components/Logo'
import {Text} from '#/components/Typography'
import {ActivityClaimItem} from '#/hypercert/ActivityClaimItem'
import {scopeTags} from '#/hypercert/WorkScope'
import {typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {spanOf} from '#/lib/format'
import {type Store, useStore} from '#/state/store'

const NSID = 'org.hypercerts.claim.activity'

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

/** Whether a claim is the viewer's: written in its repo, or naming it as a contributor. */
export function involvesViewer(r: AtRecord, store: Store) {
  if (parseAtUri(r.uri).repo === store.viewer) return true
  return (r.value.contributors ?? []).some((c: any) => {
    const id = c?.contributorIdentity
    return id?.identity === store.viewer || (typeof id?.uri === 'string' && store.get(id.uri)?.value.identifier === store.viewer)
  })
}

export function ActivityClaimsScreen() {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const {gtMobile} = useBreakpoints()
  const gutters = useGutters([0, 'base'])
  const [tag, setTag] = useState<string | null>(null)
  const all = useMemo(() => store.list(NSID).filter(r => involvesViewer(r, store)), [store])
  const tags = useMemo(() => {
    const used = new Map<string, AtRecord>()
    for (const r of all) for (const x of scopeTags(r.value.workScope, store).tags) used.set(x.uri, x)
    return [...used.values()].sort((x, y) => String(x.value.name).localeCompare(String(y.value.name)))
  }, [all, store])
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
  const title = typeName(NSID, 2)
  const create = () => router.push(`/new/${NSID}` as never)

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          {gtMobile ? (
            <Layout.Header.TitleText>{title}</Layout.Header.TitleText>
          ) : (
            <View style={[a.align_center]}>
              <Logo size={22} />
            </View>
          )}
        </Layout.Header.Content>
        <Layout.Header.Slot>
          <Button label={`New ${typeName(NSID).toLowerCase()}`} size="small" variant="ghost" color="secondary" shape="round" onPress={create}>
            <ButtonIcon icon={Plus} size="lg" />
          </Button>
        </Layout.Header.Slot>
      </Layout.Header.Outer>
      <Layout.Content>
        {!gtMobile && (
          <View style={[gutters, a.pt_lg, a.pb_xs]}>
            <Text accessibilityRole="header" style={[a.text_2xl, a.font_bold, a.leading_tight]}>
              {title}
            </Text>
          </View>
        )}
        {tags.length > 0 && (
          <View style={[a.border_b, t.atoms.border_contrast_low, a.py_md]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[gutters, a.gap_xs]}>
              <FilterChip label="All" selected={!tag} onPress={() => setTag(null)} />
              {tags.map(x => (
                <FilterChip key={x.uri} label={x.value.name} selected={tag === x.uri} onPress={() => setTag(tag === x.uri ? null : x.uri)} />
              ))}
            </ScrollView>
          </View>
        )}
        <View style={[gutters, a.pt_md]}>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {claims.length} {typeName(NSID, claims.length).toLowerCase()}
            {tag ? ' with this work scope tag' : ''}, yours or naming you as a contributor, newest first
          </Text>
        </View>
        {claims.map((r, i) => (
          <ActivityClaimItem key={r.uri} record={r} span={span} first={i === 0} />
        ))}
        {all.length === 0 && (
          <View style={[gutters, a.py_2xl, a.gap_md, a.align_start]}>
            <Text style={[a.text_lg, a.font_semi_bold]}>No {title.toLowerCase()} yet</Text>
            <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>
              An activity claim records work: who did it, what it covered, when and where.
            </Text>
            <Button label={`New ${typeName(NSID).toLowerCase()}`} size="large" color="primary" onPress={create}>
              <ButtonIcon icon={Plus} />
              <ButtonText>{`New ${typeName(NSID).toLowerCase()}`}</ButtonText>
            </Button>
          </View>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
