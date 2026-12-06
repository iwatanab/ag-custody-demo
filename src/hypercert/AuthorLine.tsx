/**
 * Who wrote a record and when (docs/PRINCIPLES.md, 6), drawn as Bluesky
 * draws a post's meta: the name and handle are one run of text that ends in
 * an ellipsis where it must, so the handle gives way first and then the
 * name, never leaving a bare "@"; the date stands apart and is always whole.
 * Plain text, for use inside a link.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {typeIcon} from '#/components/icons'
import {Text} from '#/components/Typography'
import {typeName} from '#/lexicon'
import {formatDate, formatRelative} from '#/lib/format'
import {useStore} from '#/state/store'

const NBSP = '\u00a0'

/** An account's name, then its handle, as one line that shortens from the end. */
export function NameAndHandle({did, size = 'md', underline = false}: {did: string; size?: 'sm' | 'md'; underline?: boolean}) {
  const t = useTheme()
  const store = useStore()
  const text = size === 'sm' ? a.text_sm : a.text_md
  return (
    <Text style={[text, a.flex_shrink]} numberOfLines={1}>
      <Text style={[text, a.font_semi_bold, underline && a.underline]}>{store.displayName(did)}</Text>
      <Text style={[text, t.atoms.text_contrast_medium]}>{`${NBSP}@${store.handle(did)}`}</Text>
    </Text>
  )
}

/** The first line of a list item: who wrote it, and how long ago. */
export function AuthorLine({did, date, size = 'md'}: {did: string; date?: string; size?: 'sm' | 'md'}) {
  const t = useTheme()
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <NameAndHandle did={did} size={size} />
      {date ? (
        <Text style={[size === 'sm' ? a.text_sm : a.text_md, t.atoms.text_contrast_medium, a.flex_shrink_0]} numberOfLines={1} accessibilityLabel={formatDate(date)}>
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
