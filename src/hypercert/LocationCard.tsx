import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Location as LocationIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {GeometryPreview, geometryOf} from '#/hypercert/Geometry'
import {Pill} from '#/hypercert/Pills'
import {RecordChip} from '#/hypercert/RecordChip'
import {ExternalUri} from '#/hypercert/Value'
import {type AtRecord, recordHref, type StrongRef} from '#/lib/at'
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
    <Link to={recordHref(record.uri)} label={v.name ?? 'Location'} style={[a.rounded_md, a.border, t.atoms.border_contrast_low, a.overflow_hidden]} hoverStyle={t.atoms.bg_contrast_25}>
      {shapes?.length ? <View style={[a.p_xs]}><GeometryPreview shapes={shapes} height={110} /></View> : null}
      <View style={[a.p_md, a.gap_xs]}>
        <View style={[a.flex_row, a.align_center, a.gap_xs]}>
          <LocationIcon size="sm" style={t.atoms.text_contrast_medium} />
          <Text style={[a.text_md, a.font_semi_bold, a.flex_1]} numberOfLines={1}>
            {v.name ?? 'Location'}
          </Text>
          <Pill label={v.locationType} />
        </View>
        {v.description ? <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{v.description}</Text> : null}
        <LocationValue record={record} />
      </View>
    </Link>
  )
}
