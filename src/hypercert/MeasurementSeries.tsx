/**
 * Measurements of the same `metric` and `unit` over successive periods, drawn
 * as bars in time order. Each bar carries its value, so nothing is read from
 * height alone.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'
import {formatNumber} from '#/lib/format'
import {type Series, shortPeriod} from '#/lib/series'

export {type Series, seriesOf, shortPeriod} from '#/lib/series'

export function SeriesChart({series}: {series: Series}) {
  const t = useTheme()
  const values = series.points.map(p => Number(p.value.value))
  const max = Math.max(...values, 0)
  const total = values.reduce((s, v) => s + v, 0)
  const H = 96
  return (
    <View style={[a.gap_sm, a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_low]}>
      <View style={[a.flex_row, a.align_baseline, a.justify_between, a.gap_sm, a.flex_wrap]}>
        <Text style={[a.text_md, a.font_semi_bold]}>{series.metric}</Text>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {formatNumber(String(Math.round(total * 100) / 100))} {series.unit} across {series.points.length}
        </Text>
      </View>
      <View
        style={[a.flex_row, a.align_end, a.gap_sm, {height: H + 20}]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={series.points
          .map(p => `${shortPeriod(p.value.startDate, p.value.endDate)}: ${p.value.value} ${series.unit}`)
          .join('; ')}>
        {series.points.map(p => {
          const v = Number(p.value.value)
          return (
            <View key={p.uri} style={[a.flex_1, a.align_center, a.justify_end, a.gap_2xs]}>
              <Text style={[a.text_xs, a.font_semi_bold, {fontVariant: ['tabular-nums']}]}>{formatNumber(p.value.value)}</Text>
              <View style={[a.w_full, {height: Math.max((v / (max || 1)) * H, 2), backgroundColor: t.palette.primary_500, borderTopLeftRadius: 4, borderTopRightRadius: 4}]} />
            </View>
          )
        })}
      </View>
      <View style={[a.flex_row, a.gap_sm, a.border_t, t.atoms.border_contrast_low, a.pt_xs]}>
        {series.points.map(p => (
          <Text key={p.uri} style={[a.flex_1, a.text_2xs, a.text_center, t.atoms.text_contrast_medium]} numberOfLines={2}>
            {shortPeriod(p.value.startDate, p.value.endDate)}
          </Text>
        ))}
      </View>
    </View>
  )
}
