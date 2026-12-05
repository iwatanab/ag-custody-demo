/**
 * A strong reference shown as what it points at: the target's type and
 * headline, linking to it. A reference whose CID no longer matches the record
 * says so, since it was pinned to an earlier version.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {typeIcon, Warning} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {headline, imageProperty} from '#/hypercert/summary'
import {typeName} from '#/lexicon'
import {accountHref, isDid, parseAtUri, recordHref, shorten, type StrongRef} from '#/lib/at'
import {useStore} from '#/state/store'

export function RecordChip({value}: {value: StrongRef | {uri: string; cid?: string}}) {
  const t = useTheme()
  const store = useStore()
  const current = store.get(value.uri)
  const pinned = value.cid ? store.version(value.uri, value.cid) : undefined
  const record = pinned ?? current
  const {collection} = parseAtUri(value.uri)
  const Icon = typeIcon(collection)
  const stale = !!(current && value.cid && current.cid !== value.cid)
  const gone = !current
  return (
    <Link
      to={stale || (gone && pinned) ? `${recordHref(value.uri)}?cid=${value.cid}` : recordHref(value.uri)}
      label={`${typeName(collection)}: ${record ? headline(record) : value.uri}`}
      style={[a.flex_row, a.align_center, a.gap_sm, a.rounded_md, a.border, t.atoms.border_contrast_low, a.px_sm, a.py_xs, {alignSelf: 'flex-start', maxWidth: '100%'}]}
      hoverStyle={t.atoms.bg_contrast_25}>
      {record && imageProperty(record.value) ? (
        <Avatar image={imageProperty(record.value)} size={20} shape={collection === 'app.certified.actor.profile' ? 'account' : 'record'} colorKey={value.uri} />
      ) : (
        <Icon size="sm" style={t.atoms.text_contrast_medium} />
      )}
      <View style={[a.flex_shrink]}>
        <Text style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
          {typeName(collection)}
          {record ? ` · @${store.handle(parseAtUri(value.uri).repo)}` : ''}
        </Text>
        <Text style={[a.text_sm, a.font_medium]} numberOfLines={1}>
          {record ? headline(record) : shorten(value.uri, 24, 12)}
        </Text>
      </View>
      {(stale || gone) && (
        <View style={[a.flex_row, a.align_center, a.gap_2xs]}>
          <Warning size="xs" style={t.atoms.text_contrast_medium} />
          <Text style={[a.text_2xs, t.atoms.text_contrast_medium]}>{gone ? (pinned ? 'Deleted' : 'Not found') : 'Earlier version'}</Text>
        </View>
      )}
    </Link>
  )
}

/** An account by DID: avatar, display name and handle, linking to its repo. */
export function AccountChip({did, size = 20}: {did: string; size?: number}) {
  const t = useTheme()
  const store = useStore()
  if (!isDid(did)) return <Text mono>{did}</Text>
  return (
    <Link to={accountHref(did)} label={store.displayName(did)} style={[a.flex_row, a.align_center, a.gap_xs, {alignSelf: 'flex-start', maxWidth: '100%'}]}>
      {({hovered}) => (
        <>
          <Avatar image={store.profile(did)?.value.avatar} size={size} colorKey={did} name={store.displayName(did)} />
          <Text style={[a.text_sm, a.font_semi_bold, hovered && a.underline, a.flex_shrink]} numberOfLines={1}>
            {store.displayName(did)}
          </Text>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium, a.flex_shrink]} numberOfLines={1}>
            @{store.handle(did)}
          </Text>
        </>
      )}
    </Link>
  )
}
