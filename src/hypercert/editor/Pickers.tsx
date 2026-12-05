/**
 * Choosing what a reference points at. A strong reference takes a record
 * (and pins its CID); an account reference takes a DID. When the lexicon names
 * the type a reference must point at, only records of that type are offered.
 */
import {useMemo, useState} from 'react'
import {Pressable, View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Close, Plus, Search, typeIcon} from '#/components/icons'
import {Input} from '#/components/Input'
import {Text} from '#/components/Typography'
import {RecordChip} from '#/hypercert/RecordChip'
import {headline} from '#/hypercert/summary'
import {typeName} from '#/lexicon'
import {isDid, parseAtUri, type StrongRef} from '#/lib/at'
import {matches, textOf} from '#/lib/search'
import {following} from '#/hypercert/social'
import {useStore} from '#/state/store'

const LIMIT = 40

function Remove({label, onPress}: {label: string; onPress: () => void}) {
  return (
    <Button label={label} variant="ghost" color="secondary" size="tiny" shape="round" onPress={onPress}>
      <ButtonIcon icon={Close} />
    </Button>
  )
}

export function RecordPicker({
  label,
  targets,
  value,
  multiple,
  onChange,
}: {
  label: string
  targets: string[]
  value: StrongRef[]
  multiple?: boolean
  onChange: (v: StrongRef[]) => void
}) {
  const t = useTheme()
  const store = useStore()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const chosen = new Set(value.map(v => v.uri))
  const candidates = useMemo(() => {
    const pool = targets.length ? targets.flatMap(nsid => store.list(nsid)) : store.records
    const mine = (uri: string) => parseAtUri(uri).repo === store.viewer
    return pool
      .filter(r => !chosen.has(r.uri))
      .filter(r => !q || matches(r.value, q, store.displayName(parseAtUri(r.uri).repo)))
      .sort((x, y) => Number(mine(y.uri)) - Number(mine(x.uri)))
  }, [targets, store, q, chosen])
  const add = (r: StrongRef) => {
    onChange(multiple ? [...value, r] : [r])
    if (!multiple) setOpen(false)
    setQ('')
  }
  return (
    <View style={[a.gap_sm]}>
      {value.map(v => (
        <View key={v.uri} style={[a.flex_row, a.align_center, a.gap_xs]}>
          <View style={[a.flex_shrink]}>
            <RecordChip value={v} />
          </View>
          <Remove label={`Remove ${store.get(v.uri) ? headline(store.get(v.uri)!) : v.uri} from ${label.toLowerCase()}`} onPress={() => onChange(value.filter(x => x.uri !== v.uri))} />
        </View>
      ))}
      {(multiple || value.length === 0 || open) && (
        <View style={[a.flex_row, a.flex_wrap, a.gap_sm, a.align_center]}>
          <Button
            label={open ? `Close the list for ${label.toLowerCase()}` : `Choose a record for ${label.toLowerCase()}`}
            variant="solid"
            color="secondary"
            size="small"
            onPress={() => setOpen(!open)}>
            <ButtonIcon icon={open ? Close : Plus} />
            <ButtonText>{open ? 'Close' : value.length ? 'Add a record' : 'Choose a record'}</ButtonText>
          </Button>
          {targets.length > 0 && (
            <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
              {targets.map(n => typeName(n, 2)).join(' or ')}
            </Text>
          )}
        </View>
      )}
      {!multiple && value.length > 0 && !open && (
        <View style={[a.flex_row]}>
          <Button label={`Change ${label.toLowerCase()}`} variant="ghost" color="primary" size="small" onPress={() => setOpen(true)}>
            <ButtonText>Change</ButtonText>
          </Button>
        </View>
      )}
      {open && (
        <View style={[a.rounded_md, a.border, t.atoms.border_contrast_low, a.overflow_hidden]}>
          <View style={[a.p_sm, a.border_b, t.atoms.border_contrast_low]}>
            <Input label={`Search records for ${label.toLowerCase()}`} icon={Search} value={q} onChangeText={setQ} placeholder="Search records" autoCapitalize="none" />
          </View>
          {candidates.slice(0, LIMIT).map(r => {
            const {collection, repo} = parseAtUri(r.uri)
            const Icon = typeIcon(collection)
            return (
              <Pressable
                key={r.uri}
                accessibilityRole="button"
                accessibilityLabel={`${typeName(collection)}: ${headline(r)}, by @${store.handle(repo)}`}
                onPress={() => add({uri: r.uri, cid: r.cid})}
                style={({hovered, pressed}: any) => [a.flex_row, a.align_center, a.gap_sm, a.px_md, a.py_sm, (hovered || pressed) && t.atoms.bg_contrast_25]}>
                <Icon size="md" style={t.atoms.text_contrast_medium} />
                <View style={[a.flex_1, {minWidth: 0}]}>
                  <Text style={[a.text_sm, a.font_medium]} numberOfLines={1}>
                    {headline(r)}
                  </Text>
                  <Text style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
                    {typeName(collection)} · @{store.handle(repo)}
                  </Text>
                </View>
              </Pressable>
            )
          })}
          {candidates.length === 0 && (
            <Text style={[a.p_md, a.text_sm, t.atoms.text_contrast_medium]}>No records match.</Text>
          )}
          {candidates.length > LIMIT && (
            <Text style={[a.p_md, a.text_xs, t.atoms.text_contrast_medium]}>
              {candidates.length - LIMIT} more. Search to narrow the list.
            </Text>
          )}
        </View>
      )}
    </View>
  )
}

export function AccountPicker({label, value, multiple, onChange}: {label: string; value: string[]; multiple?: boolean; onChange: (v: string[]) => void}) {
  const t = useTheme()
  const store = useStore()
  const [open, setOpen] = useState(false)
  const [entry, setEntry] = useState('')
  const add = (did: string) => {
    onChange(multiple ? [...value.filter(d => d !== did), did] : [did])
    setEntry('')
    if (!multiple) setOpen(false)
  }
  // You first, then the accounts you follow, then the rest.
  const follows = following(store)
  const rank = (d: string) => (d === store.viewer ? 0 : follows.has(d) ? 1 : 2)
  const others = store.accounts.filter(d => !value.includes(d)).sort((x, y) => rank(x) - rank(y) || store.displayName(x).localeCompare(store.displayName(y)))
  return (
    <View style={[a.gap_sm]}>
      {value.map(did => (
        <View key={did} style={[a.flex_row, a.align_center, a.gap_sm]}>
          <Avatar image={store.profile(did)?.value.avatar} size={28} colorKey={did} name={store.displayName(did)} />
          <View style={[a.flex_shrink]}>
            <Text style={[a.text_sm, a.font_medium]} numberOfLines={1}>
              {store.displayName(did)}
            </Text>
            <Text mono style={[a.text_2xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
              {did}
            </Text>
          </View>
          <Remove label={`Remove ${store.displayName(did)} from ${label.toLowerCase()}`} onPress={() => onChange(value.filter(d => d !== did))} />
        </View>
      ))}
      {(multiple || value.length === 0) && !open && (
        <View style={[a.flex_row]}>
          <Button label={`Choose an account for ${label.toLowerCase()}`} variant="solid" color="secondary" size="small" onPress={() => setOpen(true)}>
            <ButtonIcon icon={Plus} />
            <ButtonText>{value.length ? 'Add an account' : 'Choose an account'}</ButtonText>
          </Button>
        </View>
      )}
      {open && (
        <View style={[a.rounded_md, a.border, t.atoms.border_contrast_low, a.overflow_hidden]}>
          {others.map(did => (
            <Pressable
              key={did}
              accessibilityRole="button"
              accessibilityLabel={`${store.displayName(did)}${did === store.viewer ? ' (you)' : ''}, @${store.handle(did)}`}
              onPress={() => add(did)}
              style={({hovered, pressed}: any) => [a.flex_row, a.align_center, a.gap_sm, a.px_md, a.py_sm, (hovered || pressed) && t.atoms.bg_contrast_25]}>
              <Avatar image={store.profile(did)?.value.avatar} size={28} colorKey={did} name={store.displayName(did)} />
              <View style={[a.flex_1, {minWidth: 0}]}>
                <Text style={[a.text_sm, a.font_medium]} numberOfLines={1}>
                  {store.displayName(did)}
                  {did === store.viewer ? <Text style={[a.text_sm, t.atoms.text_contrast_medium]}> (you)</Text> : null}
                </Text>
                <Text style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
                  @{store.handle(did)}
                </Text>
              </View>
            </Pressable>
          ))}
          <View style={[a.p_sm, a.gap_sm, a.border_t, t.atoms.border_contrast_low]}>
            <Input label={`DID for ${label.toLowerCase()}`} value={entry} onChangeText={setEntry} placeholder="did:plc:…" mono autoCapitalize="none" invalid={!!entry && !isDid(entry)} />
            <View style={[a.flex_row, a.gap_sm]}>
              <Button label="Use this DID" size="small" color="primary" disabled={!isDid(entry)} onPress={() => add(entry)}>
                <ButtonText>Use this DID</ButtonText>
              </Button>
              <Button label="Close" size="small" variant="ghost" color="secondary" onPress={() => setOpen(false)}>
                <ButtonText>Close</ButtonText>
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
