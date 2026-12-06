/**
 * Locations (`app.certified.location`) where they are referenced: a
 * location's value as text, one location as a card with its shape, and
 * several together on one map with a list beneath.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Location as LocationIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {MapPreview} from '#/components/Map'
import {Text} from '#/components/Typography'
import {Pill} from '#/hypercert/Pills'
import {RecordChip} from '#/hypercert/RecordChip'
import {ExternalUri} from '#/hypercert/Value'
import {type AtRecord, type StrongRef} from '#/lib/at'
import {geometryOf, locationShapes} from '#/lib/geometry'
import {routes} from '#/lib/routes'
import {useStore} from '#/state/store'

/** The value of an `app.certified.location`'s `location` union, as text. */
export function LocationValue({record}: {record: AtRecord}) {
  const t = useTheme()
  const loc = record.value.location as Record<string, any> | undefined
  if (!loc) return null
  if (typeof loc.uri === 'string') return <ExternalUri uri={loc.uri} />
  if (typeof loc.string === 'string') {
    const long = loc.string.length > 80
    return (
      <Text mono={record.value.locationType !== 'address'} selectable numberOfLines={long ? 3 : undefined} style={[a.text_sm, t.atoms.text_contrast_high]}>
        {loc.string}
      </Text>
    )
  }
  return null
}

export function LocationCard({value}: {value: StrongRef}) {
  const t = useTheme()
  const store = useStore()
  const record = store.get(value.uri)
  if (!record) return <RecordChip value={value} />
  const v = record.value
  const shapes = geometryOf(v.locationType, v.location)
  return (
    <Link to={routes.record(record.uri)} label={v.name ?? 'Location'} style={[a.rounded_md, a.border, t.atoms.border_contrast_low, a.overflow_hidden]} hoverStyle={t.atoms.bg_contrast_25}>
      {shapes?.length ? <MapPreview shapes={locationShapes([record])} height={160} /> : null}
      <View style={[a.p_md, a.gap_xs]}>
        <View style={[a.flex_row, a.align_center, a.gap_xs]}>
          <LocationIcon size="sm" style={t.atoms.text_contrast_medium} />
          <Text style={[a.text_md, a.font_semi_bold, a.flex_1]} numberOfLines={1}>
            {v.name ?? 'Location'}
          </Text>
          <Pill label={v.locationType} />
        </View>
        {v.description ? <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{v.description}</Text> : null}
        {shapes?.length ? null : <LocationValue record={record} />}
      </View>
    </Link>
  )
}

/**
 * Several locations together: one map with every shape that can be drawn,
 * each labelled with its `name`, then the locations as a list.
 */
export function LocationsMap({values, to}: {values: StrongRef[]; to?: string}) {
  const t = useTheme()
  const store = useStore()
  const records = values.map(v => store.get(v.uri))
  const shapes = locationShapes(records.filter((r): r is AtRecord => !!r))
  return (
    <View style={[a.gap_sm]}>
      {shapes.length ? <MapPreview shapes={shapes} height={260} to={to} /> : null}
      <View>
        {values.map((ref, i) => {
          const r = store.get(ref.uri)
          if (!r) return <RecordChip key={ref.uri} value={ref} />
          const drawn = !!geometryOf(r.value.locationType, r.value.location)?.length
          return (
            <Link
              key={ref.uri}
              to={routes.record(r.uri)}
              label={r.value.name ?? 'Location'}
              style={[a.py_sm, a.gap_2xs, i > 0 && [a.border_t, t.atoms.border_contrast_low]]}
              hoverStyle={t.atoms.bg_contrast_25}>
              <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                <LocationIcon size="sm" style={t.atoms.text_contrast_medium} />
                <Text style={[a.text_md, a.font_semi_bold, a.flex_1]} numberOfLines={1}>
                  {r.value.name ?? 'Location'}
                </Text>
                <Pill label={r.value.locationType} />
              </View>
              {r.value.description ? (
                <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium, {paddingLeft: 22}]}>{r.value.description}</Text>
              ) : null}
              {drawn ? null : (
                <View style={{paddingLeft: 22}}>
                  <LocationValue record={r} />
                </View>
              )}
            </Link>
          )
        })}
      </View>
    </View>
  )
}
