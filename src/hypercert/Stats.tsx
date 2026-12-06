/**
 * A row of headline numbers for a scope (a record, a collection, a repo):
 * each a count or a total with the documented name of what it counts, and a
 * link to the view that breaks it down.
 */
import {View} from 'react-native'

import {atoms as a, useBreakpoints, useGutters, useTheme} from '#/alf'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {typeName} from '#/lexicon'
import {formatNumber} from '#/lib/format'
import {routes} from '#/lib/routes'
import {fundingTotals, locationsIn, timelineIn, measurementsIn, metricGroups, receiptsIn} from '#/lib/scope'
import {useStore} from '#/state/store'

export type Stat = {value: string; unit?: string; label: string; to?: string}

export function Stats({stats}: {stats: Stat[]}) {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const {gtPhone} = useBreakpoints()
  if (!stats.length) return null
  const per = gtPhone ? Math.min(stats.length, 4) : 2
  return (
    <View style={[gutters, a.flex_row, a.flex_wrap, a.pb_lg, {gap: 8}]}>
      {stats.map(s => {
        const body = (hovered: boolean) => (
          <View style={[a.rounded_md, a.border, t.atoms.border_contrast_low, a.px_md, a.py_sm, a.gap_2xs, hovered && t.atoms.bg_contrast_25]}>
            <Text style={[a.text_xl, a.font_bold, a.leading_tight, {fontVariant: ['tabular-nums']}]} numberOfLines={1}>
              {s.value}
              {s.unit ? <Text style={[a.text_sm, a.font_medium, t.atoms.text_contrast_medium]}> {s.unit}</Text> : null}
            </Text>
            <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
              {s.label}
            </Text>
          </View>
        )
        const width = {width: `${100 / per}%` as const, paddingRight: 0, flexGrow: 1, flexBasis: `${Math.floor(100 / per) - 3}%` as const}
        return s.to ? (
          <Link key={s.label} to={s.to} label={`${s.value}${s.unit ? ` ${s.unit}` : ''} ${s.label}`} style={[{flexGrow: 1, flexBasis: width.flexBasis}]}>
            {({hovered}) => body(hovered)}
          </Link>
        ) : (
          <View key={s.label} style={[{flexGrow: 1, flexBasis: width.flexBasis}]}>
            {body(false)}
          </View>
        )
      })}
    </View>
  )
}

/** The locations, measurements and funding receipts of a scope, as stats. */
export function useScopeStats(target: string): {stats: Stat[]; locations: ReturnType<typeof locationsIn>; groups: ReturnType<typeof metricGroups>} {
  const store = useStore()
  const locations = locationsIn(target, store)
  const measurements = measurementsIn(target, store)
  const groups = metricGroups(measurements)
  const receipts = receiptsIn(target, store)
  const stats: Stat[] = []
  const happened = timelineIn(target, store).reduce((n, m) => n + m.records.length, 0)
  if (happened) stats.push({value: String(happened), label: 'Records, by date', to: routes.byDate({of: target})})
  if (locations.length) stats.push({value: String(locations.length), label: typeName('app.certified.location', locations.length), to: routes.map({of: target})})
  if (measurements.length) stats.push({value: String(measurements.length), label: typeName('org.hypercerts.context.measurement', measurements.length), to: routes.measurements({of: target})})
  for (const total of fundingTotals(receipts).slice(0, 1))
    stats.push({
      value: formatNumber(String(Math.round(total.amount * 100) / 100)),
      unit: total.currency,
      label: `${total.count} ${typeName('org.hypercerts.funding.receipt', total.count).toLowerCase()}`,
    })
  return {stats, locations, groups}
}
