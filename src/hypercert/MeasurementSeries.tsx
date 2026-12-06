/**
 * Measurements of the same `metric` and `unit`, drawn as bars: in time order
 * when they cover different periods, by location when they share one. Each
 * bar is a link to its record and carries its value, so nothing is read from
 * height alone. Counts show their total; ratios and shares, which do not add
 * up, show their range. One series, one hue; values wear text colours.
 */
import {useState} from 'react'
import {Pressable, View} from 'react-native'
import {useRouter} from 'expo-router'

import {atoms as a, useTheme} from '#/alf'
import {ChevronRight} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {type AtRecord} from '#/lib/at'
import {formatNumber} from '#/lib/format'
import {routes} from '#/lib/routes'
import {isRatio, samePeriod, type Series, shortPeriod} from '#/lib/series'
import {useStore} from '#/state/store'

export {type Series, seriesOf, shortPeriod} from '#/lib/series'

const fmt = (n: number) => formatNumber(String(Math.round(n * 100) / 100))

/** The range for ratios and shares; the total for counts. */
export function seriesSummary(series: Series) {
  const values = series.points.map(p => Number(p.value.value))
  return isRatio(series.unit)
    ? `${fmt(Math.min(...values))}–${fmt(Math.max(...values))} ${series.unit}`
    : `${fmt(values.reduce((s, v) => s + v, 0))} ${series.unit} total`
}

/** How each point of a series is named: by location when periods match, else by period. */
export function usePointLabel(series: Series) {
  const store = useStore()
  const byPlace = samePeriod(series)
  return (p: AtRecord) => {
    if (!byPlace) return shortPeriod(p.value.startDate, p.value.endDate)
    const loc = p.value.locations?.[0]?.uri
    const named = loc ? store.get(loc)?.value.name : undefined
    if (named) return String(named)
    const subject = (p.value.subjects ?? []).map((s: {uri: string}) => store.get(s.uri)).find((r: AtRecord | undefined) => r?.value.title)
    return String(subject?.value.title ?? shortPeriod(p.value.startDate, p.value.endDate))
  }
}

export function SeriesChart({series, to, highlight, height = 96, bare}: {series: Series; to?: string; highlight?: string; height?: number; bare?: boolean}) {
  const t = useTheme()
  const router = useRouter()
  const [hovered, setHovered] = useState<string | null>(null)
  const labelOf = usePointLabel(series)
  const values = series.points.map(p => Number(p.value.value))
  const max = Math.max(...values, 0)
  const byPlace = samePeriod(series)
  const dense = series.points.length > 12
  const fill = t.scheme === 'light' ? t.palette.primary_400 : t.palette.primary_400
  const strong = t.scheme === 'light' ? t.palette.primary_600 : t.palette.primary_600
  const quiet = t.scheme === 'light' ? t.palette.primary_200 : t.palette.primary_300
  const title = (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <Text style={[a.text_md, a.font_semi_bold, a.flex_shrink]} numberOfLines={1}>
        {series.metric}
      </Text>
      {to && <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />}
    </View>
  )
  return (
    <View style={[a.gap_sm, !bare && [a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_low]]}>
      {!bare && (
        <View style={[a.flex_row, a.align_center, a.justify_between, a.gap_sm, a.flex_wrap]}>
          {to ? (
            <Link to={to} label={`${series.metric}: all ${series.points.length} measurements`} style={[a.flex_shrink]}>
              {title}
            </Link>
          ) : (
            title
          )}
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {seriesSummary(series)}
            {byPlace ? ` · ${shortPeriod(series.points[0].value.startDate, series.points[0].value.endDate)}` : ''}
          </Text>
        </View>
      )}
      <View style={[a.flex_row, a.align_end, {gap: dense ? 2 : 8, height: height + 20}]}>
        {series.points.map(p => {
          const v = Number(p.value.value)
          const on = hovered === p.uri || highlight === p.uri
          return (
            <Pressable
              key={p.uri}
              accessibilityRole="link"
              accessibilityLabel={`${labelOf(p)}: ${p.value.value} ${series.unit}`}
              onPress={() => router.push(routes.record(p.uri) as never)}
              onHoverIn={() => setHovered(p.uri)}
              onHoverOut={() => setHovered(null)}
              style={[a.flex_1, a.align_center, a.justify_end, a.gap_2xs, {height: height + 20}]}>
              {(!dense || on) && (
                <Text style={[a.text_xs, on ? a.font_bold : a.font_semi_bold, {fontVariant: ['tabular-nums']}]} numberOfLines={1}>
                  {formatNumber(p.value.value)}
                </Text>
              )}
              <View
                style={[
                  a.w_full,
                  {height: Math.max((v / (max || 1)) * height, 2), backgroundColor: on ? strong : highlight ? quiet : fill, borderTopLeftRadius: 4, borderTopRightRadius: 4},
                ]}
              />
            </Pressable>
          )
        })}
      </View>
      <View style={[a.flex_row, {gap: dense ? 2 : 8}, a.border_t, t.atoms.border_contrast_low, a.pt_xs]}>
        {series.points.map((p, i) => (
          <Text key={p.uri} style={[a.flex_1, a.text_2xs, a.text_center, t.atoms.text_contrast_medium]} numberOfLines={2}>
            {!dense || i === 0 || i === series.points.length - 1 || hovered === p.uri ? labelOf(p) : ''}
          </Text>
        ))}
      </View>
    </View>
  )
}

/** A few bars with no labels, for a row in a list. */
export function Sparkbars({values, width = 72, height = 28}: {values: number[]; width?: number; height?: number}) {
  const t = useTheme()
  const max = Math.max(...values, 0) || 1
  const shown = values.slice(-16)
  return (
    <View style={[a.flex_row, a.align_end, {width, height, gap: 2}]} accessibilityElementsHidden importantForAccessibility="no">
      {shown.map((v, i) => (
        <View key={i} style={[a.flex_1, {height: Math.max((v / max) * height, 2), borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: t.scheme === 'light' ? t.palette.primary_400 : t.palette.primary_500}]} />
      ))}
    </View>
  )
}
