/**
 * Records other accounts wrote that point at the signed-in account's records
 * or at the account itself, newest first: the inbound side of the repo. Each
 * says who wrote what about which of your records, and offers the answer the
 * lexicons provide (acknowledgement or badge response).
 */
import {useEffect, useState} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {typeIcon} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {InlineLink, Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {RecordBody} from '#/hypercert/bodies'
import {WITH_BODY} from '#/hypercert/GenericRecordView'
import {ResponseControls} from '#/hypercert/Responses'
import {headline} from '#/hypercert/summary'
import {typeName} from '#/lexicon'
import {isDid, parseAtUri, recordHref} from '#/lib/at'
import {formatDate} from '#/lib/format'
import {type Inbound, useStore} from '#/state/store'

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a')

/** What happened, in the record types' own names. */
function sentence(n: Inbound, store: ReturnType<typeof useStore>) {
  const {collection} = parseAtUri(n.record.uri)
  const type = typeName(collection).toLowerCase()
  const target = isDid(n.target) ? undefined : store.get(n.target)
  const targetType = target ? typeName(parseAtUri(target.uri).collection).toLowerCase() : undefined
  switch (collection) {
    case 'app.certified.graph.follow':
      return {verb: 'followed you'}
    case 'app.certified.feed.like':
      return {verb: `liked your ${targetType}`, target}
    case 'app.certified.feed.repost':
      return {verb: `reposted your ${targetType}`, target}
    case 'app.certified.graph.entityFollow':
      return {verb: `followed your ${targetType}`, target}
    case 'org.hypercerts.collection':
      return {verb: `included your ${targetType} in a collection`, target}
    case 'app.certified.badge.award':
      return {verb: target ? `awarded a badge to your ${targetType}` : 'awarded you a badge', target}
    default:
      return target ? {verb: `wrote ${article(type)} ${type} about your ${targetType}`, target} : {verb: `wrote ${article(type)} ${type} about you`}
  }
}

function NotificationRow({n, first, isNew}: {n: Inbound; first: boolean; isNew: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {repo, collection} = parseAtUri(n.record.uri)
  const Icon = typeIcon(collection)
  const {verb, target} = sentence(n, store)
  return (
    <View style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}>
      <View style={[a.align_center, a.gap_sm, {width: 42}]}>
        <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
        <Icon size="sm" style={t.atoms.text_contrast_medium} />
      </View>
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <View style={[a.gap_2xs]}>
          <View style={[a.flex_row, a.align_center, a.gap_xs]}>
            {isNew && (
              <View style={[a.rounded_full, a.px_xs, {backgroundColor: tones(t).primarySolid}]} accessibilityLabel="New">
                <Text style={[a.text_2xs, a.font_bold, {color: t.palette.white}]}>New</Text>
              </View>
            )}
            <Text style={[a.text_sm, t.atoms.text_contrast_medium, a.flex_shrink_0]}>{formatDate(String(n.record.value.createdAt ?? ''))}</Text>
          </View>
          <Text style={[a.text_md, a.leading_snug]}>
            <InlineLink to={`/at/${repo}`} style={[a.text_md, a.font_semi_bold, t.atoms.text]}>
              {store.displayName(repo)}
            </InlineLink>{' '}
            {verb}
            {target ? ': ' : ''}
            {target ? (
              <InlineLink to={recordHref(target.uri)} style={[a.text_md, a.font_medium, t.atoms.text]}>
                {headline(target)}
              </InlineLink>
            ) : null}
          </Text>
        </View>
        {!['app.certified.graph.follow', 'app.certified.feed.like', 'app.certified.feed.repost', 'app.certified.graph.entityFollow'].includes(collection) && (
          <Link
            to={recordHref(n.record.uri)}
            label={`${typeName(collection)}: ${headline(n.record)}`}
            style={[a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_low, a.gap_xs]}
            hoverStyle={t.atoms.bg_contrast_25}>
            {WITH_BODY.has(collection) ? (
              <RecordBody record={n.record} />
            ) : (
              <Text style={[a.text_md, a.font_semi_bold]} numberOfLines={2}>
                {headline(n.record)}
              </Text>
            )}
          </Link>
        )}
        <ResponseControls record={n.record} compact />
      </View>
    </View>
  )
}

export function NotificationsScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const items = store.inbound()
  const unread = store.unread
  // Mark everything seen once the screen has been shown; the "New" labels
  // stay for this visit.
  const [fresh] = useState(() => new Set(items.slice(0, unread).map(n => n.record.uri)))
  useEffect(() => {
    const id = setTimeout(store.markSeen, 600)
    return () => clearTimeout(id)
  }, [store.markSeen])

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Notifications</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[gutters, a.pt_md, a.pb_sm]}>
          <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
            {items.length} records other accounts wrote about your records or your account, newest first.
          </Text>
        </View>
        {items.map((n, i) => (
          <NotificationRow key={n.record.uri} n={n} first={i === 0} isNew={fresh.has(n.record.uri)} />
        ))}
        {items.length === 0 && (
          <Text style={[gutters, a.py_2xl, a.text_md, t.atoms.text_contrast_medium]}>
            No other account has written about your records yet.
          </Text>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
