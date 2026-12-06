/**
 * Work in a list (docs/PRINCIPLES.md, 4, 6, 7 and 9). Each piece of work
 * shows as its type does (an activity claim, a collection, any other record),
 * then the ties of the account the list is for (yours on Home, the account's
 * on its profile), what was last written about it, and, for that account's
 * own records about it that wait for an answer, whether the answer came. The
 * same list serves every account: only the ties differ.
 */
import {useMemo, useState} from 'react'
import {ScrollView, View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonText} from '#/components/Button'
import {FilterChip} from '#/components/FilterChip'
import {CircleCheck, CircleX, Clock} from '#/components/icons'
import {Text} from '#/components/Typography'
import {ActivityClaimItem} from '#/hypercert/ActivityClaimItem'
import {CollectionItem} from '#/hypercert/CollectionItem'
import {type Span} from '#/hypercert/Period'
import {Pill} from '#/hypercert/Pills'
import {RecordRow} from '#/hypercert/RecordRow'
import {typeName} from '#/lexicon'
import {AWAITED, standingOf} from '#/lib/answers'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {formatDate, formatRelative, spanOf} from '#/lib/format'
import {type Tie, TIE_LABEL, tieCounts, type Work} from '#/lib/involvement'
import {ACKNOWLEDGEMENT, ACTIVITY, BADGE_RESPONSE, COLLECTION} from '#/lib/relations'
import {useStore} from '#/state/store'

const PAGE = 15
const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a')

/** What a record did, in the record types' own names: "wrote an evaluation", "acknowledged a measurement". */
export function deed(record: AtRecord, store: ReturnType<typeof useStore>): string {
  const type = record.value.$type
  if (type === ACKNOWLEDGEMENT) {
    const subject = store.get(record.value.subject?.uri)
    const what = subject ? typeName(subject.value.$type).toLowerCase() : 'record'
    return `${record.value.acknowledged ? 'acknowledged' : 'rejected'} ${article(what)} ${what}`
  }
  if (type === BADGE_RESPONSE) return `${record.value.response === 'accepted' ? 'accepted' : 'rejected'} a badge award`
  const what = typeName(type).toLowerCase()
  return `wrote ${article(what)} ${what}`
}

/** The year-aligned span that a list's activity claims share, so their period bars compare. */
export function claimSpan(records: AtRecord[]): Span | undefined {
  const s = spanOf(records.filter(r => r.value.$type === ACTIVITY).map(r => r.value))
  if (!s) return undefined
  return {min: Date.UTC(new Date(s.min).getUTCFullYear(), 0, 1), max: Date.UTC(new Date(s.max).getUTCFullYear() + 1, 0, 1)}
}

function LatestLine({record}: {record: AtRecord}) {
  const t = useTheme()
  const store = useStore()
  const {repo} = parseAtUri(record.uri)
  const who = repo === store.viewer ? 'You' : store.displayName(repo)
  const at = String(record.value.createdAt ?? '')
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <Avatar image={store.profile(repo)?.value.avatar} size={18} colorKey={repo} name={store.displayName(repo)} />
      <Text style={[a.flex_1, a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={2} accessibilityLabel={`Latest: ${who} ${deed(record, store)}, ${formatDate(at)}`}>
        <Text style={[a.text_sm, a.font_semi_bold, t.atoms.text_contrast_high]}>{who}</Text> {deed(record, store)} · {formatRelative(at)}
      </Text>
    </View>
  )
}

/** The list account's own record about this work, and whether those it waits on have answered. */
function StakeLine({record, owner}: {record: AtRecord; owner: string}) {
  const t = useTheme()
  const store = useStore()
  const standing = standingOf(record, store)
  if (!standing.length) return null
  const whose = owner === store.viewer ? 'Your' : `${store.displayName(owner)}’s`
  return (
    <View style={[a.gap_2xs]}>
      {standing.map(s => {
        const name = s.did === store.viewer ? 'you' : store.displayName(s.did)
        const yes = s.answer ? s.answer.value.acknowledged === true || s.answer.value.response === 'accepted' : undefined
        const Icon = yes === undefined ? Clock : yes ? CircleCheck : CircleX
        const color = yes === undefined ? t.atoms.text_contrast_medium.color : yes ? tones(t).positiveText : tones(t).negativeText
        const state = yes === undefined ? `waiting on ${name}` : `${yes ? (s.answer!.value.$type === BADGE_RESPONSE ? 'accepted' : 'acknowledged') : 'rejected'} by ${name}`
        return (
          <View key={s.did} style={[a.flex_row, a.align_center, a.gap_xs]}>
            <Icon size="sm" style={{color}} />
            <Text style={[a.flex_1, a.text_sm, {color}]} numberOfLines={2}>
              {whose} {typeName(record.value.$type).toLowerCase()}: {state}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

function WorkFooter({work, owner}: {work: Work; owner: string}) {
  const store = useStore()
  const latest = work.activity[0]
  const stakes = work.activity.filter(r => parseAtUri(r.uri).repo === owner && AWAITED.has(r.value.$type)).slice(0, 2)
  const whose = owner === store.viewer ? 'Yours' : store.displayName(owner)
  return (
    <View style={[a.gap_xs]}>
      {work.ties.length > 0 && (
        <View style={[a.flex_row, a.flex_wrap, a.gap_xs]} accessible accessibilityLabel={`${whose}: ${work.ties.map(x => TIE_LABEL[x].toLowerCase()).join(', ')}`}>
          {work.ties.map(tie => (
            <Pill key={tie} label={TIE_LABEL[tie]} tone={tie === 'following' ? 'neutral' : 'primary'} />
          ))}
        </View>
      )}
      {latest ? <LatestLine record={latest} /> : null}
      {stakes.map(r => (
        <StakeLine key={r.uri} record={r} owner={owner} />
      ))}
    </View>
  )
}

/** One piece of work, as its type shows it, with the list account's ties to it. */
export function WorkCard({work, owner, first, span}: {work: Work; owner: string; first?: boolean; span?: Span}) {
  const footer = <WorkFooter work={work} owner={owner} />
  const type = work.record.value.$type
  if (type === ACTIVITY) return <ActivityClaimItem record={work.record} span={span} first={first} footer={footer} />
  if (type === COLLECTION) return <CollectionItem record={work.record} first={first} footer={footer} />
  return <RecordRow record={work.record} first={first} footer={footer} />
}

/**
 * A list of work, the most recently active first, narrowed by one tie at a
 * time. Ties are relations, never roles: a filter appears only when some
 * work carries it.
 */
export function WorkList({owner, work, empty}: {owner: string; work: Work[]; empty?: React.ReactNode}) {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const [tie, setTie] = useState<Tie | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const counts = useMemo(() => tieCounts(work), [work])
  const shown = useMemo(() => (tie ? work.filter(w => w.ties.includes(tie)) : work), [work, tie])
  const span = useMemo(() => claimSpan(shown.map(w => w.record)), [shown])
  if (work.length === 0) return <>{empty ?? null}</>
  return (
    <View>
      {counts.length > 1 && work.length > 3 && (
        <View style={[a.border_b, t.atoms.border_contrast_low, a.py_sm]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[gutters, a.gap_xs]}
            accessibilityRole="radiogroup"
            accessibilityLabel="How the work is tied">
            <FilterChip role="radio" label={`All ${work.length}`} selected={!tie} onPress={() => setTie(null)} />
            {counts.map(c => (
              <FilterChip key={c.tie} role="radio" label={`${TIE_LABEL[c.tie]} ${c.count}`} selected={tie === c.tie} onPress={() => setTie(tie === c.tie ? null : c.tie)} />
            ))}
          </ScrollView>
        </View>
      )}
      {shown.slice(0, limit).map((w, i) => (
        <WorkCard key={w.record.uri} work={w} owner={owner} first={i === 0} span={span} />
      ))}
      {shown.length > limit ? (
        <View style={[gutters, a.py_lg, a.border_t, t.atoms.border_contrast_low]}>
          <Button label="Show more work" size="large" color="secondary" onPress={() => setLimit(n => n + PAGE)}>
            <ButtonText>Show more work</ButtonText>
          </Button>
        </View>
      ) : null}
    </View>
  )
}
