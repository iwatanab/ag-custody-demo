/**
 * Measurements at any level. With `?of=` the scope is one record, a
 * collection with its items, or an account's repo; without, the signed-in
 * account's. The index lists each metric with its values at a glance; a
 * metric's page (`?metric=&unit=`) charts every value, shows the ones with
 * locations on a map, and lists the records behind them.
 */
import {useMemo} from 'react'
import {View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Button, ButtonIcon} from '#/components/Button'
import {ChevronRight, Download} from '#/components/icons'
import {IS_WEB} from '#/env'
import {headline} from '#/hypercert/summary'
import {type AtRecord} from '#/lib/at'
import {measurementsCsv} from '#/lib/csv'
import {download, fileName} from '#/lib/download'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {MapPreview} from '#/components/Map'
import {Text} from '#/components/Typography'
import {locationShapes} from '#/hypercert/Geometry'
import {SeriesChart, seriesSummary, Sparkbars} from '#/hypercert/MeasurementSeries'
import {RecordRow} from '#/hypercert/RecordRow'
import {typeName} from '#/lexicon'
import {formatNumber, formatPeriod} from '#/lib/format'
import {locationsIn, measurementsIn, metricGroups, valueByLocation} from '#/lib/scope'
import {ExploreViews} from '#/shell/ExploreViews'
import {useStore} from '#/state/store'
import {ScopeLine} from '#/screens/Locations'

const NSID = 'org.hypercerts.context.measurement'

/** Takes the listed measurements away as CSV. */
function DownloadButton({records, name}: {records: AtRecord[]; name: string}) {
  const store = useStore()
  if (!IS_WEB || !records.length) return null
  const nameOf = (uri: string) => {
    const r = store.get(uri)
    return r ? headline(r) : undefined
  }
  return (
    <Button label={`Download ${records.length} measurements as CSV`} size="small" variant="ghost" color="secondary" shape="round" onPress={() => download(`${fileName(name)}.csv`, measurementsCsv(records, nameOf), 'text/csv')}>
      <ButtonIcon icon={Download} size="lg" />
    </Button>
  )
}

export function MeasurementsScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{of?: string; metric?: string; unit?: string}>()
  const target = params.of ? String(params.of) : store.viewer
  const groups = useMemo(() => metricGroups(measurementsIn(target, store)), [target, store])
  const of = `&of=${encodeURIComponent(target)}`
  const group = params.metric ? groups.find(g => g.metric === String(params.metric) && g.unit === String(params.unit ?? g.unit)) : undefined

  if (params.metric) {
    const series = group ? {metric: group.metric, unit: group.unit, points: group.records} : undefined
    const values = group ? valueByLocation(group) : new Map()
    const shapes = group
      ? locationShapes(locationsIn(target, store).filter(l => values.has(l.uri)).concat([...values.keys()].map(u => store.get(u)!).filter(Boolean)).filter((l, i, all) => all.findIndex(x => x.uri === l.uri) === i)).map(s => ({
          ...s,
          value: formatNumber(String(values.get(s.id.split('#')[0])?.value ?? '')),
        }))
      : []
    const dates = group ? group.records.flatMap(r => [r.value.startDate, r.value.endDate]).filter(Boolean).sort() : []
    return (
      <Layout.Screen>
        <Layout.Header.Outer>
          <Layout.Header.BackButton />
          <Layout.Header.Content>
            <Layout.Header.TitleText>{String(params.metric)}</Layout.Header.TitleText>
            <Layout.Header.SubtitleText>{typeName(NSID, 2)}</Layout.Header.SubtitleText>
          </Layout.Header.Content>
          <Layout.Header.Slot>
            <DownloadButton records={group?.records ?? []} name={String(params.metric)} />
          </Layout.Header.Slot>
        </Layout.Header.Outer>
        <Layout.Content>
          {params.of ? <ScopeLine target={target} /> : null}
          {!group || !series ? (
            <Text style={[gutters, a.py_2xl, a.text_md, t.atoms.text_contrast_medium]}>No measurements of this metric here.</Text>
          ) : (
            <>
              <View style={[gutters, a.pt_lg, a.pb_lg, a.gap_md]}>
                <View style={[a.gap_2xs]}>
                  <Text style={[a.text_3xl, a.font_bold, a.leading_tight, {fontVariant: ['tabular-nums']}]}>{seriesSummary(series).replace(/ total$/, '').replace(` ${group.unit}`, '')}
                    <Text style={[a.text_lg, a.font_medium, t.atoms.text_contrast_medium]}> {group.unit}{group.ratio ? '' : ' total'}</Text>
                  </Text>
                  <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                    {group.records.length} {typeName(NSID, group.records.length).toLowerCase()}
                    {dates.length ? ` · ${formatPeriod(dates[0], dates[dates.length - 1])}` : ''}
                  </Text>
                </View>
                {group.records.length > 1 ? <SeriesChart series={series} height={140} bare /> : null}
                {values.size > 1 && shapes.length > 0 ? (
                  <MapPreview shapes={shapes} height={260} to={`/locations?metric=${encodeURIComponent(group.metric)}&unit=${encodeURIComponent(group.unit)}${of}`} />
                ) : null}
              </View>
              <View style={[a.border_t, t.atoms.border_contrast_low]}>
                {group.records
                  .slice()
                  .reverse()
                  .map((r, i) => (
                    <RecordRow key={r.uri} record={r} first={i === 0} showType={false} />
                  ))}
              </View>
            </>
          )}
        </Layout.Content>
      </Layout.Screen>
    )
  }

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        {params.of ? <Layout.Header.BackButton /> : <Layout.Header.MenuButton />}
        <Layout.Header.Content>
          <Layout.Header.TitleText>{typeName(NSID, 2)}</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot>
          <DownloadButton records={groups.flatMap(g => g.records)} name={typeName(NSID, 2)} />
        </Layout.Header.Slot>
      </Layout.Header.Outer>
      <Layout.Content>
        <ExploreViews />
        {params.of ? <ScopeLine target={target} /> : null}
        <View style={[gutters, a.pt_md, a.pb_xs]}>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {groups.reduce((n, g) => n + g.records.length, 0)} {typeName(NSID, 2).toLowerCase()} of {groups.length} metrics
          </Text>
        </View>
        {groups.map((g, i) => {
          const series = {metric: g.metric, unit: g.unit, points: g.records}
          return (
            <Link
              key={`${g.metric}${g.unit}`}
              to={`/measurements?metric=${encodeURIComponent(g.metric)}&unit=${encodeURIComponent(g.unit)}${of}`}
              label={`${g.metric}: ${g.records.length} ${typeName(NSID, g.records.length).toLowerCase()}, ${seriesSummary(series)}`}
              style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_md, i > 0 && [a.border_t, t.atoms.border_contrast_low]]}
              hoverStyle={t.atoms.bg_contrast_25}>
              <View style={[a.flex_1, a.gap_2xs, {minWidth: 0}]}>
                <Text style={[a.text_md, a.font_semi_bold]} numberOfLines={1}>
                  {g.metric}
                </Text>
                <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
                  {g.records.length === 1 ? `${formatNumber(String(g.values[0]))} ${g.unit}` : `${seriesSummary(series)} · ${g.records.length}`}
                </Text>
              </View>
              {g.records.length > 1 ? <Sparkbars values={g.values} /> : null}
              <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />
            </Link>
          )
        })}
        {groups.length === 0 && (
          <View style={[gutters, a.py_2xl, a.gap_sm]}>
            <Text style={[a.text_lg, a.font_semi_bold]}>No {typeName(NSID, 2).toLowerCase()} yet</Text>
            <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>A measurement records a metric, a unit and a value about one or more records.</Text>
            <Link to={`/new/${NSID}`} label={`New ${typeName(NSID).toLowerCase()}`} style={[a.self_start]}>
              <Text style={[a.text_md, a.font_semi_bold, a.underline]}>New {typeName(NSID).toLowerCase()}</Text>
            </Link>
          </View>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
