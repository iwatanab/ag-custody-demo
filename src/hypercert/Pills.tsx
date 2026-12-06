/**
 * Small labels. Pills use Bluesky's full-radius, contrast-25 surface; a pill
 * that leads somewhere is a link. Status is always spelled out, never shown by
 * colour alone.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {type Icon, typeIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {typeName} from '#/lexicon'
import {type AtRecord} from '#/lib/at'
import {routes} from '#/lib/routes'

export function Pill({label, icon: Icon, mono, tone = 'neutral'}: {label: string; icon?: Icon; mono?: boolean; tone?: 'neutral' | 'primary' | 'positive' | 'negative'}) {
  const t = useTheme()
  const color =
    tone === 'primary' ? t.palette.primary_600 : tone === 'positive' ? t.palette.positive_700 : tone === 'negative' ? t.palette.negative_600 : t.atoms.text_contrast_high.color
  const bg =
    tone === 'primary' ? t.palette.primary_50 : tone === 'positive' ? t.palette.positive_50 : tone === 'negative' ? t.palette.negative_50 : t.palette.contrast_50
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs, a.rounded_full, {alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 4}]}>
      {Icon && <Icon size="xs" style={{color}} />}
      <Text mono={mono} style={[a.text_xs, a.font_medium, {color}]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

/** The record type, linking to its lexicon. */
export function TypePill({nsid, link = true}: {nsid: string; link?: boolean}) {
  const pill = <Pill label={typeName(nsid)} icon={typeIcon(nsid)} />
  return link ? (
    <Link to={routes.lexicon(nsid)} label={`Lexicon: ${typeName(nsid)}`}>
      {pill}
    </Link>
  ) : (
    pill
  )
}

/** A work scope tag or vocabulary tag, linking to the tag record. */
export function TagPill({tag}: {tag: AtRecord}) {
  const t = useTheme()
  return (
    <Link
      to={routes.record(tag.uri)}
      label={`${typeName(tag.value.$type)}: ${tag.value.name}`}
      style={[a.rounded_full, a.border, t.atoms.border_contrast_low, {paddingHorizontal: 10, paddingVertical: 4}]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_high]} numberOfLines={1}>
        {tag.value.name}
      </Text>
    </Link>
  )
}
