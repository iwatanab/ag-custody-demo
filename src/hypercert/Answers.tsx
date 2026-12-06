/**
 * What needs your answer, at the top of Home (docs/PRINCIPLES.md, 6 and 12).
 * Only the lexicons' own cases ask (src/lib/answers.ts): an evaluation of
 * your record, your record gathered into a collection, being named among an
 * activity claim's contributors, and a badge award. Each says who wrote what
 * about which of your records, and is answered in place; one account's
 * records of one type are gathered and can be answered at once. An inbox: it
 * empties as you answer.
 */
import {useState} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonText} from '#/components/Button'
import {CircleCheck, typeIcon} from '#/components/icons'
import {InlineLink} from '#/components/Link'
import {H2, Text} from '#/components/Typography'
import {AnswerAll, GroupRows} from '#/hypercert/AnswerRuns'
import {ResponseControls} from '#/hypercert/Responses'
import {typeName} from '#/lexicon'
import {inboxGroups, type InboxGroup} from '#/lib/answers'
import {isDid, parseAtUri} from '#/lib/at'
import {formatDate, formatRelative} from '#/lib/format'
import {routes} from '#/lib/routes'
import {headline} from '#/lib/summary'
import {type Inbound, useStore} from '#/state/store'

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a')

/** What a record written about yours did, in the record types' own names. */
export function sentence(n: Inbound, store: ReturnType<typeof useStore>) {
  const {collection} = parseAtUri(n.record.uri)
  const type = typeName(collection).toLowerCase()
  const target = isDid(n.target) ? undefined : store.get(n.target)
  const targetType = target ? typeName(parseAtUri(target.uri).collection).toLowerCase() : undefined
  switch (collection) {
    case 'org.hypercerts.collection':
      return {verb: `gathered your ${targetType} into a collection`, target}
    case 'app.certified.badge.award':
      return {verb: target ? `awarded a badge to your ${targetType}` : 'awarded you a badge', target}
    case 'org.hypercerts.claim.activity':
      return {verb: 'named you as a contributor to an activity claim', target: n.record}
    default:
      return target ? {verb: `wrote ${article(type)} ${type} about your ${targetType}`, target} : {verb: `wrote ${article(type)} ${type} about you`}
  }
}

/** One record waiting for your answer: who, what, about which of yours, and the answer buttons. */
function AnswerRow({n, first}: {n: Inbound; first: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {repo, collection} = parseAtUri(n.record.uri)
  const Icon = typeIcon(collection)
  const {verb, target} = sentence(n, store)
  const at = String(n.record.value.createdAt ?? '')
  return (
    <View style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}>
      <View style={[a.align_center, a.gap_sm, {width: 42}]}>
        <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
        <Icon size="sm" style={t.atoms.text_contrast_medium} />
      </View>
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <Text style={[a.text_md, a.leading_snug]}>
          <InlineLink to={routes.account(repo)} style={[a.text_md, a.font_semi_bold, t.atoms.text]}>
            {store.displayName(repo)}
          </InlineLink>{' '}
          {verb}
          {target ? ': ' : ''}
          {target ? (
            <InlineLink to={routes.record(target.uri)} style={[a.text_md, a.font_medium, t.atoms.text]}>
              {headline(target)}
            </InlineLink>
          ) : null}
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]} accessibilityLabel={formatDate(at)}>
            {' · '}
            {formatRelative(at)}
          </Text>
        </Text>
        {target?.uri !== n.record.uri ? (
          <InlineLink to={routes.record(n.record.uri)} style={[a.text_sm, {color: tones(t).link}]}>
            {`Open the ${typeName(collection).toLowerCase()}: ${headline(n.record)}`}
          </InlineLink>
        ) : null}
        <ResponseControls record={n.record} compact />
      </View>
    </View>
  )
}

/** One account's records of one type waiting for you: how many, and one press to answer them all. */
function RunBlock({group, first}: {group: InboxGroup<Inbound>; first: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {repo, collection} = parseAtUri(group.items[0].record.uri)
  const n = group.items.length
  return (
    <View style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}>
      <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <Text style={[a.text_md, a.leading_snug]}>
          <InlineLink to={routes.account(repo)} style={[a.text_md, a.font_semi_bold, t.atoms.text]}>
            {store.displayName(repo)}
          </InlineLink>
          {` wrote ${n} ${typeName(collection, n).toLowerCase()} about your records`}
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]} accessibilityLabel={formatDate(group.at)}>
            {' · '}
            {formatRelative(group.at)}
          </Text>
        </Text>
        <GroupRows records={group.items.map(x => x.record)} />
        <AnswerAll records={group.items.map(x => x.record)} />
      </View>
    </View>
  )
}

/** Nothing left to answer: said plainly. */
function AllAnswered() {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  return (
    <View style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_sm, a.border_b, t.atoms.border_contrast_low]}>
      <CircleCheck size="md" style={{color: tones(t).positiveText}} />
      <Text style={[a.flex_1, a.text_md, t.atoms.text_contrast_medium]}>Nothing waits for your answer.</Text>
    </View>
  )
}

/** The top of Home: everything that waits for your answer, runs from one account gathered. */
export function NeedsYou({limit = 4, heading = true}: {limit?: number; heading?: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const open = store.waiting()
  const groups = inboxGroups(open)
  const [all, setAll] = useState(false)
  // Answered on another visit, or nothing ever asked: say so only to whoever has had something to answer.
  if (!open.length) return store.inbound().length ? <AllAnswered /> : null
  const shown = all ? groups : groups.slice(0, limit)
  return (
    <View style={[a.border_b, t.atoms.border_contrast_low]}>
      {heading ? (
        <View style={[gutters, a.pt_lg, a.pb_xs, a.flex_row, a.align_baseline, a.gap_xs]}>
          <H2 style={[a.text_lg, a.font_semi_bold, a.leading_tight]}>Needs your answer</H2>
          <Text style={[a.text_md, t.atoms.text_contrast_medium]}>{open.length}</Text>
        </View>
      ) : null}
      {shown.map((g, i) => (g.items.length > 1 ? <RunBlock key={g.key} group={g} first={i === 0} /> : <AnswerRow key={g.key} n={g.items[0]} first={i === 0} />))}
      {groups.length > shown.length ? (
        <View style={[gutters, a.pb_md]}>
          <Button label={`Show all ${open.length} waiting for your answer`} size="small" color="secondary" onPress={() => setAll(true)}>
            <ButtonText>{`Show all ${open.length}`}</ButtonText>
          </Button>
        </View>
      ) : null}
    </View>
  )
}
