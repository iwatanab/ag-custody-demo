/**
 * A record in a list. Who wrote it comes first, because in Hypercerts any
 * account may publish a record about another's work: the avatar and handle are
 * the record's repo. Then the type, the date, and the type's body.
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {typeIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {AuthorLine} from '#/hypercert/AuthorLine'
import {RecordBody} from '#/hypercert/bodies'
import {AnswerLines} from '#/hypercert/Thread'
import {propertyName, typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {routes} from '#/lib/routes'
import {headline} from '#/lib/summary'
import {useStore} from '#/state/store'

export function RecordRow({record, path, first, showType = true, footer}: {record: AtRecord; path?: string; first?: boolean; showType?: boolean; footer?: ReactNode}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {repo, collection} = parseAtUri(record.uri)
  const Icon = typeIcon(collection)
  return (
    <Link
      to={routes.record(record.uri)}
      label={`${typeName(collection)} by ${store.displayName(repo)}: ${headline(record)}`}
      style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
      <View style={[a.flex_1, a.gap_xs, {minWidth: 0}]}>
        <AuthorLine did={repo} date={record.value.createdAt ? String(record.value.createdAt) : undefined} />
        {showType && (
          <View style={[a.flex_row, a.align_center, a.gap_xs]}>
            <Icon size="xs" style={t.atoms.text_contrast_medium} />
            <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]} numberOfLines={1}>
              {typeName(collection)}
              {path ? ` · ${propertyName(path.split('.')[0])}` : ''}
            </Text>
          </View>
        )}
        <RecordBody record={record} />
        <AnswerLines record={record} />
        {footer}
      </View>
    </Link>
  )
}
