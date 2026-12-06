/**
 * Notifications (docs/PRINCIPLES.md, 6, 12 and 15): everything other accounts
 * wrote about you or your records, newest first, grouped as social apps group
 * them, with what is new since you last looked marked in words. Home keeps
 * what waits for your answer at the top; here it is one tab of all of it, and
 * each record that waits can be answered in place, as on Home.
 */
import {useEffect, useMemo, useState} from 'react'
import {View} from 'react-native'
import {useLocalSearchParams, useRouter} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {EntityFollow, Follow, type Icon, Like, Repost, typeIcon} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {InlineLink, Link} from '#/components/Link'
import {TabBar} from '#/components/TabBar'
import {Text} from '#/components/Typography'
import {AnswerAll, GroupRows} from '#/hypercert/AnswerRuns'
import {NeedsYou, sentence} from '#/hypercert/Answers'
import {Pill} from '#/hypercert/Pills'
import {AnswerPill, answerOf, askOf, awaits, ResponseControls} from '#/hypercert/Responses'
import {typeName} from '#/lexicon'
import {isDid, parseAtUri} from '#/lib/at'
import {formatDate, formatRelative} from '#/lib/format'
import {groupNotifications, isPointer, type NoteGroup} from '#/lib/notifications'
import {routes} from '#/lib/routes'
import {headline} from '#/lib/summary'
import {type Inbound, useStore} from '#/state/store'

const POINTER: Record<string, {icon: Icon; verb: (what: string) => string}> = {
  'app.certified.feed.like': {icon: Like, verb: what => `liked your ${what}`},
  'app.certified.feed.repost': {icon: Repost, verb: what => `reposted your ${what}`},
  'app.certified.graph.follow': {icon: Follow, verb: () => 'followed you'},
  'app.certified.graph.entityFollow': {icon: EntityFollow, verb: what => `follows your ${what}`},
}

/** "A", "A and B", "A and 2 others", by display name. */
function who(dids: string[], name: (did: string) => string) {
  const unique = [...new Set(dids)]
  if (unique.length === 1) return name(unique[0])
  if (unique.length === 2) return `${name(unique[0])} and ${name(unique[1])}`
  return `${name(unique[0])} and ${unique.length - 1} others`
}

function NewMark() {
  return <Pill label="New" tone="primary" />
}

/** Likes, reposts and follows of one thing, by one account or several. */
function PointerRow({group, isNew, first}: {group: NoteGroup<Inbound>; isNew: boolean; first: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const lead = group.notes[0]
  const {icon: Glyph, verb} = POINTER[lead.record.value.$type]
  const authors = [...new Set(group.notes.map(n => parseAtUri(n.record.uri).repo))]
  const target = isDid(lead.target) ? undefined : store.get(lead.target)
  const what = target ? typeName(parseAtUri(target.uri).collection).toLowerCase() : ''
  return (
    <View style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low], isNew && {backgroundColor: t.palette.primary_25}]}>
      <View style={[a.align_center, {width: 42}]}>
        <Glyph size="lg" style={t.atoms.text_contrast_medium} />
      </View>
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <View style={[a.flex_row, a.flex_wrap, a.gap_xs, a.align_center]}>
          {authors.slice(0, 5).map(d => (
            <Link key={d} to={routes.account(d)} label={store.displayName(d)} style={[a.rounded_full]}>
              <Avatar image={store.profile(d)?.value.avatar} size={30} colorKey={d} name={store.displayName(d)} />
            </Link>
          ))}
        </View>
        <Text style={[a.text_md, a.leading_snug]}>
          <Text style={[a.text_md, a.font_semi_bold]}>{who(authors, store.displayName)}</Text> {verb(what)}
          {target ? ': ' : ''}
          {target ? (
            <InlineLink to={routes.record(target.uri)} style={[a.text_md, a.font_medium, t.atoms.text]}>
              {headline(target)}
            </InlineLink>
          ) : null}
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]} accessibilityLabel={formatDate(group.at)}>
            {' · '}
            {formatRelative(group.at)}
          </Text>
        </Text>
        {isNew ? <NewMark /> : null}
      </View>
    </View>
  )
}

/** A record, or a run of one account's records, written about yours or about you. */
function RecordNote({group, isNew, first}: {group: NoteGroup<Inbound>; isNew: boolean; first: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const lead = group.notes[0]
  const {repo, collection} = parseAtUri(lead.record.uri)
  const Glyph = typeIcon(collection)
  const n = group.notes.length
  const one = n === 1
  const {verb, target} = sentence(lead, store)
  const ask = one ? askOf(lead.record, store) : undefined
  const answer = ask ? answerOf(ask, store) : undefined
  return (
    <View style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low], isNew && {backgroundColor: t.palette.primary_25}]}>
      <View style={[a.align_center, a.gap_sm, {width: 42}]}>
        <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
        <Glyph size="sm" style={t.atoms.text_contrast_medium} />
      </View>
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <Text style={[a.text_md, a.leading_snug]}>
          <InlineLink to={routes.account(repo)} style={[a.text_md, a.font_semi_bold, t.atoms.text]}>
            {store.displayName(repo)}
          </InlineLink>{' '}
          {one ? verb : `wrote ${n} ${typeName(collection, n).toLowerCase()} about your records`}
          {one && target ? ': ' : ''}
          {one && target ? (
            <InlineLink to={routes.record(target.uri)} style={[a.text_md, a.font_medium, t.atoms.text]}>
              {headline(target)}
            </InlineLink>
          ) : null}
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]} accessibilityLabel={formatDate(group.at)}>
            {' · '}
            {formatRelative(group.at)}
          </Text>
        </Text>
        {one && target?.uri !== lead.record.uri ? (
          <Link
            to={routes.record(lead.record.uri)}
            label={`${typeName(collection)}: ${headline(lead.record)}`}
            style={[a.self_start, a.justify_center, {minHeight: 24, maxWidth: '100%'}]}>
            {({hovered}) => (
              <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium, hovered && a.underline]} numberOfLines={3}>
                {headline(lead.record)}
              </Text>
            )}
          </Link>
        ) : null}
        {!one ? <GroupRows records={group.notes.map(x => x.record)} /> : null}
        {!one ? <AnswerAll records={group.notes.map(x => x.record)} /> : null}
        {one && answer ? <AnswerPill answer={answer} /> : null}
        {one && !answer && ask && awaits(lead.record, store) ? <ResponseControls record={lead.record} compact /> : null}
        {isNew ? <NewMark /> : null}
      </View>
    </View>
  )
}

export function NotificationsScreen() {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const gutters = useGutters([0, 'base'])
  const {tab: linked} = useLocalSearchParams<{tab?: string}>()
  const [tab, setTab] = useState(linked === 'answer' ? 'answer' : 'all')
  // What came after the last visit stays marked new for this visit; the count on the tab clears now.
  const [since] = useState(store.seenAt)
  const markSeen = store.markSeen
  useEffect(() => {
    markSeen()
  }, [markSeen])
  const groups = useMemo(() => groupNotifications(store.inbound()), [store])
  const waiting = store.waiting().length
  const select = (key: string) => {
    setTab(key)
    router.setParams({tab: key === 'answer' ? 'answer' : undefined} as never)
  }
  return (
    <Layout.Screen>
      <Layout.Header.Outer noBottomBorder>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Notifications</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <TabBar
          tabs={[
            {key: 'all', label: 'All'},
            {key: 'answer', label: 'Needs your answer', count: waiting},
          ]}
          selected={tab}
          onSelect={select}
        />
        {tab === 'answer' ? (
          waiting ? (
            <NeedsYou limit={Infinity} heading={false} />
          ) : (
            <Text style={[gutters, a.py_xl, a.text_md, t.atoms.text_contrast_medium]}>Nothing waits for your answer.</Text>
          )
        ) : groups.length ? (
          groups.map((g, i) => {
            const isNew = !!since ? g.at > since : true
            return isPointer(g.notes[0].record) ? (
              <PointerRow key={g.key} group={g} isNew={isNew} first={i === 0} />
            ) : (
              <RecordNote key={g.key} group={g} isNew={isNew} first={i === 0} />
            )
          })
        ) : (
          <View style={[gutters, a.py_2xl, a.gap_sm]}>
            <Text style={[a.text_xl, a.font_bold]}>No notifications yet</Text>
            <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>
              When another account writes about you or your records, likes, reposts or follows them, it shows here.
            </Text>
          </View>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
