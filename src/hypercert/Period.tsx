/**
 * A record's period: its dates in words, and a bar placing it on a time scale.
 * Lists pass one shared scale so periods can be compared row by row.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Calendar} from '#/components/icons'
import {Text} from '#/components/Typography'
import {formatDuration, formatPeriod, placeOn, spanOf, yearOf} from '#/lib/format'

export type Span = {min: number; max: number}

export function PeriodText({startDate, endDate, withDuration = true}: {startDate?: string; endDate?: string; withDuration?: boolean}) {
  const t = useTheme()
  const text = formatPeriod(startDate, endDate)
  if (!text) return null
  const duration = withDuration ? formatDuration(startDate, endDate) : ''
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <Calendar size="xs" style={t.atoms.text_contrast_medium} />
      <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
        {text}
        {duration ? ` · ${duration}` : ''}
      </Text>
    </View>
  )
}

/**
 * The period on a track. With `span` the track is shared with other rows;
 * without, the track is the period's own year range.
 */
export function PeriodBar({startDate, endDate, span, showScale}: {startDate?: string; endDate?: string; span?: Span; showScale?: boolean}) {
  const t = useTheme()
  const own = span ?? yearsAround(startDate, endDate)
  if (!own) return null
  const place = placeOn(own, startDate, endDate)
  if (!place) return null
  const years = showScale ? yearTicks(own) : []
  return (
    <View style={[a.w_full]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[a.w_full, a.rounded_full, a.overflow_hidden, {height: 6, backgroundColor: t.palette.contrast_50}]}>
        <View
          style={[
            a.absolute,
            a.rounded_full,
            {
              top: 0,
              bottom: 0,
              left: `${place.left * 100}%`,
              width: `${Math.max(place.width * 100, 1.5)}%`,
              backgroundColor: t.palette.primary_500,
            },
          ]}
        />
        {years.map(y => (
          <View key={y.year} style={[a.absolute, {top: 0, bottom: 0, width: 1, left: `${y.at * 100}%`, backgroundColor: t.palette.contrast_200}]} />
        ))}
      </View>
      {showScale && years.length > 0 && (
        <View style={[a.w_full, {height: 16, marginTop: 4}]}>
          {years.map(y => (
            <Text key={y.year} style={[a.absolute, a.text_2xs, t.atoms.text_contrast_medium, {left: `${y.at * 100}%`, marginLeft: 3}]}>
              {y.year}
            </Text>
          ))}
        </View>
      )}
    </View>
  )
}

/** The whole calendar years a period falls in. */
function yearsAround(start?: string, end?: string): Span | undefined {
  const s = spanOf([{startDate: start, endDate: end}]) ?? spanOf([{startDate: start, endDate: start}])
  const from = start ?? end
  if (!from) return undefined
  const y0 = new Date(from).getUTCFullYear()
  const y1 = new Date(end ?? from).getUTCFullYear()
  void s
  return {min: Date.UTC(y0, 0, 1), max: Date.UTC(y1 + 1, 0, 1)}
}

function yearTicks(span: Span) {
  const out: {year: number; at: number}[] = []
  for (let y = yearOf(span.min); y <= yearOf(span.max); y++) {
    const at = (Date.UTC(y, 0, 1) - span.min) / (span.max - span.min)
    if (at >= 0 && at < 1) out.push({year: y, at})
  }
  return out
}
