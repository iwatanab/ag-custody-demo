/**
 * Measurements of the same `metric` and `unit`, drawn as bars: in time order
 * when they cover different periods, by location when they share one. Each
 * bar carries its value, so nothing is read from height alone. Counts show
 * their total; ratios and shares, which do not add up, show their range.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'
import {formatNumber} from '#/lib/format'
import {isRatio, samePeriod, type Series, shortPeriod} from '#/lib/series'
import {type AtRecord} from '#/lib/at'
import {useStore} from '#/state/store'

export {type Series, seriesOf, shortPeriod} from '#/lib/series'

export function SeriesChart({series}: {series: Series}) {
  const t = useTheme()
  const store = useStore()
  const values = series.points.map(p => Number(p.value.value))
  const max = Math.max(...values, 0)
  const total = values.reduce((s, v) => s + v, 0)
  const byPlace = samePeriod(series)
  const placeOf = (p: AtRecord) => {
    const loc = p.value.locations?.[0]?.uri
    const named = loc ? store.get(loc)?.value.name : undefined
    if (named) return named
    const subject = (p.value.subjects ?? []).map((s: {uri: string}) => store.get(s.uri)).find((r: AtRecord | undefined) => r?.value.title)
    return subject?.value.title ?? shortPeriod(p.value.startDate, p.value.endDate)
  }
  const labelOf = (p: AtRecord) => (byPlace ? placeOf(p) : shortPeriod(p.value.startDate, p.value.endDate))
  const fmt = (n: number) => formatNumber(String(Math.round(n * 100) / 100))
  const summary = isRatio(series.unit)
    ? `${fmt(Math.min(...values))}–${fmt(Math.max(...values))} ${series.unit}`
    : `${fmt(total)} ${series.unit} in all`
  const H = 96
  return (
    <View style={[a.gap_sm, a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_low]}>
      <View style={[a.flex_row, a.align_baseline, a.justify_between, a.gap_sm, a.flex_wrap]}>
        <Text style={[a.text_md, a.font_semi_bold]}>{series.metric}</Text>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {summary}
          {byPlace ? ` · ${shortPeriod(series.points[0].value.startDate, series.points[0].value.endDate)}` : ''}
        </Text>
      </View>
      <View
        style={[a.flex_row, a.align_end, a.gap_sm, {height: H + 20}]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={series.points
          .map(p => `${labelOf(p)}: ${p.value.value} ${series.unit}`)
          .join('; ')}>
        {series.points.map(p => {
          const v = Number(p.value.value)
          return (
            <View key={p.uri} style={[a.flex_1, a.align_center, a.justify_end, a.gap_2xs]}>
              <Text style={[a.text_xs, a.font_semi_bold, {fontVariant: ['tabular-nums']}]}>{formatNumber(p.value.value)}</Text>
              <View style={[a.w_full, {height: Math.max((v / (max || 1)) * H, 2), backgroundColor: t.scheme === 'light' ? t.palette.primary_400 : t.palette.primary_500, borderTopLeftRadius: 4, borderTopRightRadius: 4}]} />
            </View>
          )
        })}
      </View>
      <View style={[a.flex_row, a.gap_sm, a.border_t, t.atoms.border_contrast_low, a.pt_xs]}>
        {series.points.map(p => (
          <Text key={p.uri} style={[a.flex_1, a.text_2xs, a.text_center, t.atoms.text_contrast_medium]} numberOfLines={2}>
            {labelOf(p)}
          </Text>
        ))}
      </View>
    </View>
  )
}
