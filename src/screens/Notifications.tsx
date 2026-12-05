/**
 * Records other accounts wrote that point at the signed-in account's records
 * or at the account itself, newest first: the inbound side of the repo. Each
 * says who wrote what about which of your records. Grouped as social apps
 * group them: likes, reposts and follows of one thing ("and 2 others"), and a
 * run of records of one type by one account. Records the lexicons expect an
 * answer to (acknowledgement or badge response) offer it in place; the
 * Unanswered tab holds only those, with "Acknowledge all" for a run.
 */
import {useEffect, useState} from 'react'
import {View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {CircleCheck, typeIcon} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {TabBar} from '#/components/TabBar'
import {InlineLink, Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {RecordBody} from '#/hypercert/bodies'
import {WITH_BODY} from '#/hypercert/GenericRecordView'
import {AnswerAll, GroupRows} from '#/hypercert/FeedCard'
import {awaits, ResponseControls, unanswered} from '#/hypercert/Responses'
import {headline} from '#/hypercert/summary'
import {typeName} from '#/lexicon'
import {isDid, parseAtUri, recordHref} from '#/lib/at'
import {groupNotes, type NoteGroup} from '#/lib/feed'
import {formatDate, formatRelative} from '#/lib/format'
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
            {isNew && <NewPill />}
            <Text style={[a.text_sm, t.atoms.text_contrast_medium, a.flex_shrink_0]} accessibilityLabel={formatDate(String(n.record.value.createdAt ?? ''))}>
              {formatRelative(String(n.record.value.createdAt ?? ''))}
            </Text>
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
        {awaits(n.record, store) ? <ResponseControls record={n.record} compact /> : null}
      </View>
    </View>
  )
}

const POINTERS = new Set(['app.certified.graph.follow', 'app.certified.feed.like', 'app.certified.feed.repost', 'app.certified.graph.entityFollow'])

function NewPill() {
  const t = useTheme()
  return (
    <View style={[a.rounded_full, a.px_xs, {backgroundColor: tones(t).primarySolid}]} accessibilityLabel="New">
      <Text style={[a.text_2xs, a.font_bold, {color: t.palette.white}]}>New</Text>
    </View>
  )
}

/** Several notifications as one: several accounts pointing at one thing, or one account's run of records. */
function GroupedRow({group, first, isNew}: {group: NoteGroup; first: boolean; isNew: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const lead = group.notes[0]
  const {repo, collection} = parseAtUri(lead.record.uri)
  const Icon = typeIcon(collection)
  const authors = [...new Set(group.notes.map(n => parseAtUri(n.record.uri).repo))]
  const n = group.notes.length
  const pointer = POINTERS.has(collection)
  const {verb, target} = sentence(lead as Inbound, store)
  const targets = [...new Set(group.notes.map(x => x.target))].map(u => (isDid(u) ? undefined : store.get(u))).filter(Boolean) as NonNullable<ReturnType<typeof store.get>>[]
  const targetTypes = [...new Set(targets.map(x => parseAtUri(x.uri).collection))]
  const aboutWhat = targetTypes.length === 1 ? typeName(targetTypes[0], targets.length).toLowerCase() : 'records'
  return (
    <View style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}>
      <View style={[a.align_center, a.gap_sm, {width: 42}]}>
        <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
        <Icon size="sm" style={t.atoms.text_contrast_medium} />
      </View>
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        {pointer && authors.length > 1 ? (
          <View style={[a.flex_row, a.gap_xs]}>
            {authors.slice(1, 6).map(d => (
              <Avatar key={d} image={store.profile(d)?.value.avatar} size={24} colorKey={d} name={store.displayName(d)} />
            ))}
          </View>
        ) : null}
        <View style={[a.gap_2xs]}>
          <View style={[a.flex_row, a.align_center, a.gap_xs]}>
            {isNew && <NewPill />}
            <Text style={[a.text_sm, t.atoms.text_contrast_medium, a.flex_shrink_0]} accessibilityLabel={formatDate(group.at)}>
              {formatRelative(group.at)}
            </Text>
          </View>
          <Text style={[a.text_md, a.leading_snug]}>
            <InlineLink to={`/at/${repo}`} style={[a.text_md, a.font_semi_bold, t.atoms.text]}>
              {store.displayName(repo)}
            </InlineLink>
            {pointer ? (
              <>
                {authors.length > 1 ? ` and ${authors.length - 1} ${authors.length === 2 ? 'other' : 'others'} ` : ' '}
                {verb}
                {target ? ': ' : ''}
                {target ? (
                  <InlineLink to={recordHref(target.uri)} style={[a.text_md, a.font_medium, t.atoms.text]}>
                    {headline(target)}
                  </InlineLink>
                ) : null}
              </>
            ) : (
              ` wrote ${n} ${typeName(collection, n).toLowerCase()} about your ${aboutWhat}`
            )}
          </Text>
        </View>
        {!pointer ? <GroupRows records={group.notes.map(x => x.record)} /> : null}
        {!pointer ? <AnswerAll records={group.notes.map(x => x.record)} /> : null}
      </View>
    </View>
  )
}

/** Above a run in the Unanswered tab: who it is from, and one press to acknowledge them all. */
function RunBar({group}: {group: NoteGroup}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {repo, collection} = parseAtUri(group.notes[0].record.uri)
  return (
    <View style={[gutters, a.py_sm, a.flex_row, a.align_center, a.flex_wrap, a.gap_sm, a.border_t, t.atoms.border_contrast_low, t.atoms.bg_contrast_25]}>
      <Text style={[a.flex_1, a.text_sm, a.font_medium, t.atoms.text_contrast_high, {minWidth: 160}]}>
        {group.notes.length} {typeName(collection, group.notes.length).toLowerCase()} from {store.displayName(repo)}
      </Text>
      <AnswerAll records={group.notes.map(n => n.record)} />
    </View>
  )
}

/** Nothing left to answer: said plainly, with where to go next. */
function InboxZero() {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  return (
    <View style={[gutters, a.py_2xl, a.gap_sm, a.align_start]}>
      <CircleCheck size="2xl" style={{color: tones(t).positiveText}} />
      <Text style={[a.text_xl, a.font_bold]}>All answered</Text>
      <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>
        Nothing is waiting for your answer. Records others write about yours that call for one will appear here.
      </Text>
    </View>
  )
}

export function NotificationsScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const all = store.inbound()
  const open = unanswered(store)
  const params = useLocalSearchParams<{show?: string}>()
  const [tab, setTab] = useState(params.show === 'unanswered' ? 'unanswered' : 'all')
  const items = tab === 'unanswered' ? open : all
  const groups = groupNotes(items)
  const unread = store.unread
  // Mark everything seen once the screen has been shown; the "New" labels
  // stay for this visit.
  const [fresh] = useState(() => new Set(all.slice(0, unread).map(n => n.record.uri)))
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
        <TabBar
          tabs={[
            {key: 'all', label: 'All', count: all.length},
            {key: 'unanswered', label: 'Unanswered', count: open.length},
          ]}
          selected={tab}
          onSelect={setTab}
        />
        {tab === 'unanswered'
          ? groups.map((g, gi) => (
              <View key={g.key}>
                {g.notes.length > 1 ? <RunBar group={g} /> : null}
                {g.notes.map((n, i) => (
                  <NotificationRow key={n.record.uri} n={n as Inbound} first={gi === 0 && i === 0 && g.notes.length === 1} isNew={fresh.has(n.record.uri)} />
                ))}
              </View>
            ))
          : groups.map((g, i) =>
              g.notes.length === 1 ? (
                <NotificationRow key={g.key} n={g.notes[0] as Inbound} first={i === 0} isNew={fresh.has(g.key)} />
              ) : (
                <GroupedRow key={g.key} group={g} first={i === 0} isNew={g.notes.some(n => fresh.has(n.record.uri))} />
              ),
            )}
        {items.length === 0 &&
          (tab === 'unanswered' ? (
            <InboxZero />
          ) : (
            <Text style={[gutters, a.py_2xl, a.text_md, t.atoms.text_contrast_medium]}>No other account has written about your records yet.</Text>
          ))}
      </Layout.Content>
    </Layout.Screen>
  )
}
