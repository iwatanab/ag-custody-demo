/**
 * A collection (`org.hypercerts.collection`) as a row in a list: who
 * gathered it and when come first, as on every record (docs/PRINCIPLES.md,
 * 6); then the collection's own avatar beside its title, its description,
 * and what it holds, counted by type.
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Collection as CollectionIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {AuthorLine, TypeLine} from '#/hypercert/AuthorLine'
import {propertyName, typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {routes} from '#/lib/routes'
import {useStore} from '#/state/store'

/** `footer` adds the reader's ties to the collection, in a list of work. */
export function CollectionItem({record, first, footer}: {record: AtRecord; first?: boolean; footer?: ReactNode}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const v = record.value
  const {repo} = parseAtUri(record.uri)
  const items = (v.items ?? []) as {itemIdentifier: {uri: string}}[]
  const kinds = new Map<string, number>()
  for (const it of items) {
    const c = parseAtUri(it.itemIdentifier.uri).collection
    kinds.set(c, (kinds.get(c) ?? 0) + 1)
  }
  return (
    <Link
      to={routes.record(record.uri)}
      label={`${typeName(v.$type)} by ${store.displayName(repo)}: ${v.title}`}
      style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <View style={[a.gap_2xs]}>
          <AuthorLine did={repo} date={v.createdAt} />
          <TypeLine collection={v.$type} extra={v.type} />
        </View>
        <View style={[a.flex_row, a.align_center, a.gap_sm]}>
          {v.avatar ? <Avatar image={v.avatar} size={32} shape="record" colorKey={record.uri} icon={CollectionIcon} /> : null}
          <Text style={[a.text_lg, a.font_semi_bold, a.leading_snug, a.flex_shrink]} numberOfLines={2}>
            {v.title}
          </Text>
        </View>
        {v.shortDescription ? (
          <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]} numberOfLines={3}>
            {v.shortDescription}
          </Text>
        ) : null}
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {propertyName('items')}: {[...kinds.entries()].map(([c, n]) => `${n} ${typeName(c, n).toLowerCase()}`).join(', ') || 'none'}
        </Text>
        {footer}
      </View>
    </Link>
  )
}
