/**
 * The map. With `?of=` it shows the locations of one scope (a record, a
 * collection with its items, or an account's repo); without, the signed-in
 * account's. Shapes can be shaded by any measurement metric that has values
 * at two or more of them. Selecting a shape shows what is recorded there.
 */
import {useMemo, useState} from 'react'
import {Pressable, ScrollView, useWindowDimensions, View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, themes, useBreakpoints, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {ChevronRight, Close, Location as LocationIcon} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {InteractiveMap, type MapShape} from '#/components/Map'
import {Text} from '#/components/Typography'
import {ContextCounts} from '#/hypercert/ActivityClaimItem'
import {locationShapes} from '#/hypercert/Geometry'
import {LocationValue} from '#/hypercert/LocationCard'
import {Pill} from '#/hypercert/Pills'
import {headline} from '#/hypercert/summary'
import {typeName} from '#/lexicon'
import {type AtRecord, isDid, parseAtUri, recordHref} from '#/lib/at'
import {formatNumber} from '#/lib/format'
import {locationsIn, measurementsIn, metricGroups, type MetricGroup, valueByLocation} from '#/lib/scope'
import {ExploreViews} from '#/shell/ExploreViews'
import {useStore} from '#/state/store'

const LOCATION = 'app.certified.location'
const MEASUREMENT = 'org.hypercerts.context.measurement'
/** One hue, light to dark, for shading by a value. Fixed, since it sits on imagery. */
const RAMP = (['primary_100', 'primary_200', 'primary_300', 'primary_400', 'primary_500', 'primary_600'] as const).map(k => themes.light.palette[k])
const rampAt = (f: number) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(f * (RAMP.length - 1))))]

function Chip({label, selected, onPress}: {label: string; selected: boolean; onPress: () => void}) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      style={[a.rounded_full, a.border, {paddingHorizontal: 12, paddingVertical: 6}, selected ? {backgroundColor: t.palette.contrast_900, borderColor: t.palette.contrast_900} : t.atoms.border_contrast_low]}>
      <Text style={[a.text_sm, a.font_medium, selected ? t.atoms.text_inverted : t.atoms.text_contrast_high]}>{label}</Text>
    </Pressable>
  )
}

/** What a scope is, in one line under the header. */
export function ScopeLine({target}: {target: string}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const record = isDid(target) ? undefined : store.get(target)
  const label = isDid(target) ? store.displayName(target) : record ? headline(record) : target
  const kind = isDid(target) ? 'Repo' : typeName(parseAtUri(target).collection)
  return (
    <Link to={isDid(target) ? `/at/${target}` : recordHref(target)} label={`${kind}: ${label}`} style={[gutters, a.py_sm, a.flex_row, a.align_center, a.gap_sm, a.border_b, t.atoms.border_contrast_low]} hoverStyle={t.atoms.bg_contrast_25}>
      {isDid(target) ? <Avatar image={store.profile(target)?.value.avatar} size={20} colorKey={target} name={label} /> : null}
      <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{kind}</Text>
      <Text style={[a.text_sm, a.font_semi_bold, a.flex_1]} numberOfLines={1}>
        {label}
      </Text>
      <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />
    </Link>
  )
}

function Selected({record, onClose}: {record: AtRecord; onClose: () => void}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const here = store.backlinks(record.uri).filter(b => b.record.value.$type === MEASUREMENT && b.path.startsWith('locations')).map(b => b.record)
  const groups = metricGroups(here)
  return (
    <View style={[gutters, a.py_md, a.gap_sm, a.border_b, t.atoms.border_contrast_low]}>
      <View style={[a.flex_row, a.align_start, a.gap_sm]}>
        <Link to={recordHref(record.uri)} label={`${typeName(LOCATION)}: ${record.value.name ?? ''}`} style={[a.flex_1, a.gap_2xs]}>
          {({hovered}) => (
            <>
              <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                <Text style={[a.text_lg, a.font_bold, a.leading_tight, a.flex_shrink, hovered && a.underline]} numberOfLines={2}>
                  {record.value.name ?? typeName(LOCATION)}
                </Text>
                <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />
              </View>
              {record.value.description ? <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>{record.value.description}</Text> : null}
            </>
          )}
        </Link>
        <Pressable accessibilityRole="button" accessibilityLabel="Clear the selection" onPress={onClose} style={[a.align_center, a.justify_center, a.rounded_full, t.atoms.bg_contrast_50, {width: 28, height: 28}]}>
          <Close size="sm" style={t.atoms.text} />
        </Pressable>
      </View>
      {groups.length > 0 && (
        <View>
          {groups.slice(0, 8).map(g => {
            const latest = g.records[g.records.length - 1]
            return (
              <Link key={`${g.metric}${g.unit}`} to={recordHref(latest.uri)} label={`${g.metric}: ${latest.value.value} ${g.unit}`} style={[a.flex_row, a.justify_between, a.gap_md, a.py_2xs]}>
                {({hovered}) => (
                  <>
                    <Text style={[a.text_sm, a.flex_1, t.atoms.text_contrast_medium, hovered && a.underline]} numberOfLines={1}>
                      {g.metric}
                    </Text>
                    <Text style={[a.text_sm, a.font_semi_bold, {fontVariant: ['tabular-nums']}]}>
                      {formatNumber(String(latest.value.value))} <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{g.unit}</Text>
                    </Text>
                  </>
                )}
              </Link>
            )
          })}
        </View>
      )}
      <ContextCounts uri={record.uri} />
    </View>
  )
}

export function LocationsScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {gtMobile} = useBreakpoints()
  const window = useWindowDimensions()
  const params = useLocalSearchParams<{of?: string; metric?: string; unit?: string; focus?: string}>()
  const target = params.of ? String(params.of) : store.viewer
  const [selected, setSelected] = useState<string | undefined>(params.focus ? String(params.focus) : undefined)
  const [shade, setShade] = useState<string | null>(params.metric ? `${params.metric}\u0000${params.unit ?? ''}` : null)

  const locations = useMemo(() => locationsIn(target, store), [target, store])
  const base = useMemo(() => locationShapes(locations), [locations])
  const drawn = useMemo(() => new Set(base.map(s => s.id.split('#')[0])), [base])
  const groups = useMemo(
    () => metricGroups(measurementsIn(target, store)).filter(g => [...valueByLocation(g).keys()].filter(u => drawn.has(u)).length >= 2),
    [target, store, drawn],
  )
  const group: MetricGroup | undefined = groups.find(g => `${g.metric}\u0000${g.unit}` === shade)
  const shapes: MapShape[] = useMemo(() => {
    if (!group) return base
    const values = valueByLocation(group)
    const nums = [...values.values()].map(v => v.value)
    const [lo, hi] = [Math.min(...nums), Math.max(...nums)]
    return base.map(s => {
      const v = values.get(s.id.split('#')[0])
      return v ? {...s, value: formatNumber(String(v.value)), fill: rampAt(hi === lo ? 1 : (v.value - lo) / (hi - lo))} : s
    })
  }, [base, group])
  const selectedRecord = selected ? store.get(selected.split('#')[0]) : undefined
  const height = Math.round(gtMobile ? Math.min(Math.max(window.height * 0.56, 360), 560) : Math.min(Math.max(window.height * 0.5, 300), 460))

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        {params.of ? <Layout.Header.BackButton /> : <Layout.Header.MenuButton />}
        <Layout.Header.Content>
          <Layout.Header.TitleText>Map</Layout.Header.TitleText>
          <Layout.Header.SubtitleText>{`${locations.length} ${typeName(LOCATION, locations.length).toLowerCase()}`}</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <ExploreViews />
        {params.of ? <ScopeLine target={target} /> : null}
        {base.length > 0 ? (
          <InteractiveMap shapes={shapes} height={height} selected={selected} onSelect={setSelected} focus={params.focus ? [String(params.focus)] : undefined} />
        ) : null}
        {groups.length > 0 && (
          <View style={[a.border_b, t.atoms.border_contrast_low, a.py_sm]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[gutters, a.gap_xs, a.align_center]} accessibilityRole="radiogroup" accessibilityLabel={`Shade by ${typeName(MEASUREMENT).toLowerCase()}`}>
              <Chip label="No shading" selected={!group} onPress={() => setShade(null)} />
              {groups.map(g => {
                const k = `${g.metric}\u0000${g.unit}`
                return <Chip key={k} label={g.metric} selected={shade === k} onPress={() => setShade(shade === k ? null : k)} />
              })}
            </ScrollView>
            {group && (
              <View style={[gutters, a.pt_sm, a.flex_row, a.align_center, a.gap_sm]}>
                <Text style={[a.text_xs, t.atoms.text_contrast_medium, {fontVariant: ['tabular-nums']}]}>{formatNumber(String(group.min))}</Text>
                <View style={[a.flex_row, a.rounded_full, a.overflow_hidden, {height: 8, width: 120}]}>
                  {RAMP.map(c => (
                    <View key={c} style={[a.flex_1, {backgroundColor: c}]} />
                  ))}
                </View>
                <Text style={[a.text_xs, t.atoms.text_contrast_medium, {fontVariant: ['tabular-nums']}]}>
                  {formatNumber(String(group.max))} {group.unit}
                </Text>
                <Link to={`/measurements?metric=${encodeURIComponent(group.metric)}&unit=${encodeURIComponent(group.unit)}&of=${encodeURIComponent(target)}`} label={`${group.metric}: all measurements`} style={[a.flex_1, a.align_end]}>
                  {({hovered}) => <Text style={[a.text_sm, a.font_medium, hovered && a.underline]}>{typeName(MEASUREMENT, 2)}</Text>}
                </Link>
              </View>
            )}
          </View>
        )}
        {selectedRecord ? <Selected record={selectedRecord} onClose={() => setSelected(undefined)} /> : null}
        <View style={[gutters, a.pt_md, a.pb_xs]}>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {locations.length} {typeName(LOCATION, locations.length).toLowerCase()}
          </Text>
        </View>
        {locations.map((r, i) => {
          const onMap = drawn.has(r.uri)
          const on = selected?.split('#')[0] === r.uri
          const row = (
            <View style={[a.flex_row, a.align_center, a.gap_sm]}>
              <LocationIcon size="sm" style={t.atoms.text_contrast_medium} />
              <View style={[a.flex_1, {minWidth: 0}]}>
                <Text style={[a.text_md, on ? a.font_bold : a.font_semi_bold]} numberOfLines={1}>
                  {r.value.name ?? typeName(LOCATION)}
                </Text>
                {r.value.description ? (
                  <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
                    {r.value.description}
                  </Text>
                ) : null}
                {onMap ? null : <LocationValue record={r} />}
              </View>
              {onMap ? null : <Pill label={r.value.locationType} />}
            </View>
          )
          const style = [gutters, a.py_sm, i > 0 && [a.border_t, t.atoms.border_contrast_low], on && t.atoms.bg_contrast_25]
          return onMap ? (
            <Pressable key={r.uri} accessibilityRole="button" aria-selected={on} accessibilityLabel={`Show ${r.value.name ?? 'location'} on the map`} onPress={() => setSelected(on ? undefined : r.uri)} style={({hovered}: any) => [style, hovered && t.atoms.bg_contrast_25]}>
              {row}
            </Pressable>
          ) : (
            <Link key={r.uri} to={recordHref(r.uri)} label={String(r.value.name ?? typeName(LOCATION))} style={style} hoverStyle={t.atoms.bg_contrast_25}>
              {row}
            </Link>
          )
        })}
        {locations.length === 0 && (
          <View style={[gutters, a.py_2xl, a.gap_sm]}>
            <Text style={[a.text_lg, a.font_semi_bold]}>No {typeName(LOCATION, 2).toLowerCase()} yet</Text>
            <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>A location record gives a place as coordinates, GeoJSON or an address. Other records point at it.</Text>
            <Link to={`/new/${LOCATION}`} label={`New ${typeName(LOCATION).toLowerCase()}`} style={[a.self_start]}>
              <Text style={[a.text_md, a.font_semi_bold, a.underline]}>New {typeName(LOCATION).toLowerCase()}</Text>
            </Link>
          </View>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
