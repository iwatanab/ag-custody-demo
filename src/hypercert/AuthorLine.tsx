/**
 * Who wrote a record and when, as the first line of a list item
 * (docs/PRINCIPLES.md, 6). As in Bluesky's post meta: the handle gives way
 * first, then the name; the date is always whole. Plain text, for use inside
 * a link that opens the record.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {typeIcon} from '#/components/icons'
import {Text} from '#/components/Typography'
import {typeName} from '#/lexicon'
import {formatDate, formatRelative} from '#/lib/format'
import {useStore} from '#/state/store'

export function AuthorLine({did, date}: {did: string; date?: string}) {
  const t = useTheme()
  const store = useStore()
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <Text style={[a.text_md, a.font_semi_bold, {flexShrink: 0, maxWidth: '72%'}]} numberOfLines={1}>
        {store.displayName(did)}
      </Text>
      <Text style={[a.text_md, t.atoms.text_contrast_medium, {flexShrink: 10}]} numberOfLines={1}>
        @{store.handle(did)}
      </Text>
      {date ? (
        <Text style={[a.text_md, t.atoms.text_contrast_medium, a.flex_shrink_0]} numberOfLines={1} accessibilityLabel={formatDate(date)}>
          · {formatRelative(date)}
        </Text>
      ) : null}
    </View>
  )
}

/** The record's type, with its icon, under the author line. */
export function TypeLine({collection, extra}: {collection: string; extra?: string}) {
  const t = useTheme()
  const Icon = typeIcon(collection)
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <Icon size="xs" style={t.atoms.text_contrast_medium} />
      <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]} numberOfLines={1}>
        {typeName(collection)}
        {extra ? ` · ${extra}` : ''}
      </Text>
    </View>
  )
}
