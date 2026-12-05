/**
 * An account's activity claims: those in its repo and those by others that
 * name it as a contributor, newest first, each placed on one shared time
 * scale. The work scope tags those claims use filter the list. Shown on
 * profiles.
 */
import {useMemo, useState} from 'react'
import {Pressable, ScrollView, View} from 'react-native'
import {useRouter} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Plus} from '#/components/icons'
import {Text} from '#/components/Typography'
import {ActivityClaimItem} from '#/hypercert/ActivityClaimItem'
import {scopeTags} from '#/hypercert/WorkScope'
import {typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {spanOf} from '#/lib/format'
import {type Store, useStore} from '#/state/store'

const NSID = 'org.hypercerts.claim.activity'

/** A rounded chip that narrows a list; one is selected at a time. */
export function FilterChip({label, selected, onPress, role = 'button'}: {label: string; selected: boolean; onPress: () => void; role?: 'button' | 'radio'}) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole={role}
      {...(role === 'radio' ? {'aria-checked': selected} : {'aria-selected': selected})}
      accessibilityLabel={label}
      onPress={onPress}
      style={({hovered}: any) => [
        a.rounded_full,
        a.border,
        {paddingHorizontal: 12, paddingVertical: 6},
        selected ? {backgroundColor: t.palette.contrast_900, borderColor: t.palette.contrast_900} : [t.atoms.border_contrast_low, hovered && t.atoms.bg_contrast_25],
      ]}>
      <Text style={[a.text_sm, a.font_medium, selected ? t.atoms.text_inverted : t.atoms.text_contrast_high]}>{label}</Text>
    </Pressable>
  )
}

/** Whether a claim involves an account: written in its repo, or naming it as a contributor. */
export function involves(r: AtRecord, did: string, store: Pick<Store, 'get'>) {
  if (parseAtUri(r.uri).repo === did) return true
  return (r.value.contributors ?? []).some((c: any) => {
    const id = c?.contributorIdentity
    return id?.identity === did || (typeof id?.uri === 'string' && store.get(id.uri)?.value.identifier === did)
  })
}

export function claimsOf(did: string, store: Store) {
  return store.list(NSID).filter(r => involves(r, did, store))
}

export function ActivityClaimList({did}: {did: string}) {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const gutters = useGutters([0, 'base'])
  const [tag, setTag] = useState<string | null>(null)
  const all = useMemo(() => claimsOf(did, store), [did, store])
  const tags = useMemo(() => {
    const used = new Map<string, AtRecord>()
    for (const r of all) for (const x of scopeTags(r.value.workScope, store).tags) used.set(x.uri, x)
    return [...used.values()].sort((x, y) => String(x.value.name).localeCompare(String(y.value.name)))
  }, [all, store])
  const claims = useMemo(() => (tag ? all.filter(r => scopeTags(r.value.workScope, store).tags.some(x => x.uri === tag)) : all), [all, tag, store])
  const span = useMemo(() => {
    const s = spanOf(all.map(r => r.value))
    if (!s) return undefined
    const y0 = new Date(s.min).getUTCFullYear()
    const y1 = new Date(s.max).getUTCFullYear()
    return {min: Date.UTC(y0, 0, 1), max: Date.UTC(y1 + 1, 0, 1)}
  }, [all])
  const mine = did === store.viewer

  if (all.length === 0) {
    return (
      <View style={[gutters, a.py_2xl, a.gap_md, a.align_start]}>
        <Text style={[a.text_lg, a.font_semi_bold]}>No {typeName(NSID, 2).toLowerCase()} yet</Text>
        <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>
          An activity claim records work: who did it, what it covered, when and where.
        </Text>
        {mine ? (
          <Button label={`New ${typeName(NSID).toLowerCase()}`} size="large" color="primary" onPress={() => router.push(`/new/${NSID}` as never)}>
            <ButtonIcon icon={Plus} />
            <ButtonText>{`New ${typeName(NSID).toLowerCase()}`}</ButtonText>
          </Button>
        ) : null}
      </View>
    )
  }
  return (
    <View>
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
          {tag ? ' with this work scope tag' : ''}, in this repo or naming this account as a contributor, newest first
        </Text>
      </View>
      {claims.map((r, i) => (
        <ActivityClaimItem key={r.uri} record={r} span={span} first={i === 0} />
      ))}
    </View>
  )
}
