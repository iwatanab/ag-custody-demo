/**
 * Answering records other accounts write about yours, with the records the
 * lexicons provide for it:
 *
 * - org.hypercerts.context.acknowledgement: "a record owner acknowledging an
 *   evaluation", "an activity owner acknowledging inclusion in a collection",
 *   "a contributor acknowledging inclusion in an activity". `acknowledged`
 *   is true (acknowledged) or false (rejected).
 * - app.certified.badge.response: a badge award's recipient answers
 *   `accepted` or `rejected`.
 */
import {useState} from 'react'
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {CircleCheck, CircleX} from '#/components/icons'
import {Input} from '#/components/Input'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {propertyName, typeName} from '#/lexicon'
import {type AtRecord, isStrongRef, parseAtUri, recordHref, type StrongRef} from '#/lib/at'
import {type Store, useStore} from '#/state/store'

const ACK = 'org.hypercerts.context.acknowledgement'
const BADGE_RESPONSE = 'app.certified.badge.response'

/** Record types whose existence about your record calls for an acknowledgement. */
const ACKNOWLEDGEABLE = new Set([
  'org.hypercerts.context.evaluation',
  'org.hypercerts.context.attachment',
  'org.hypercerts.context.measurement',
  'org.hypercerts.funding.receipt',
  'org.hypercerts.claim.activity',
  'org.hypercerts.claim.contribution',
])

export type Ask =
  | {kind: 'acknowledgement'; subject: StrongRef; context?: StrongRef}
  | {kind: 'badge'; award: StrongRef}

/** What the viewer can answer to a record someone else wrote, if anything. */
export function askOf(record: AtRecord, store: Store): Ask | undefined {
  const {repo, collection} = parseAtUri(record.uri)
  if (repo === store.viewer) return undefined
  const ref = {uri: record.uri, cid: record.cid}
  const mine = (uri: string) => parseAtUri(uri).repo === store.viewer
  if (collection === 'app.certified.badge.award') {
    const s = record.value.subject
    const forViewer = s?.did === store.viewer || (typeof s?.uri === 'string' && mine(s.uri))
    return forViewer ? {kind: 'badge', award: ref} : undefined
  }
  if (collection === 'org.hypercerts.collection') {
    const item = (record.value.items ?? []).map((i: any) => i.itemIdentifier).find((r: unknown) => isStrongRef(r) && mine(r.uri))
    return item ? {kind: 'acknowledgement', subject: {uri: item.uri, cid: item.cid}, context: ref} : undefined
  }
  if (ACKNOWLEDGEABLE.has(collection)) return {kind: 'acknowledgement', subject: ref}
  return undefined
}

/** The viewer's existing answer to an ask, newest first. */
export function answerOf(ask: Ask, store: Store): AtRecord | undefined {
  const own = store.repo(store.viewer)
  if (ask.kind === 'badge') return own.find(r => r.value.$type === BADGE_RESPONSE && r.value.badgeAward?.uri === ask.award.uri)
  return own.find(
    r =>
      r.value.$type === ACK &&
      r.value.subject?.uri === ask.subject.uri &&
      (ask.context ? r.value.context?.uri === ask.context.uri : !r.value.context),
  )
}

/** "Acknowledged" or "Rejected", with an icon so it does not rely on colour. */
export function AnswerPill({answer}: {answer: AtRecord}) {
  const t = useTheme()
  const yes = answer.value.$type === BADGE_RESPONSE ? answer.value.response === 'accepted' : answer.value.acknowledged === true
  const word = answer.value.$type === BADGE_RESPONSE ? (yes ? 'Accepted' : 'Rejected') : yes ? 'Acknowledged' : 'Rejected'
  const Icon = yes ? CircleCheck : CircleX
  const color = yes ? tones(t).positiveText : tones(t).negativeText
  return (
    <Link to={recordHref(answer.uri)} label={`${word} by you: ${typeName(answer.value.$type)}`} style={[a.flex_row, a.align_center, a.gap_xs, a.self_start]}>
      {({hovered}) => (
        <>
          <Icon size="sm" style={{color}} />
          <Text style={[a.text_sm, a.font_semi_bold, {color}, hovered && a.underline]}>{word}</Text>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>by you</Text>
        </>
      )}
    </Link>
  )
}

/** Shows the viewer's answer, or the buttons to give one. */
export function ResponseControls({record, compact}: {record: AtRecord; compact?: boolean}) {
  const t = useTheme()
  const store = useStore()
  const [commenting, setCommenting] = useState(false)
  const [comment, setComment] = useState('')
  const ask = askOf(record, store)
  if (!ask) return null
  const answer = answerOf(ask, store)
  const now = () => new Date().toISOString()

  if (answer) {
    return (
      <View style={[a.flex_row, a.align_center, a.flex_wrap, a.gap_md]}>
        <AnswerPill answer={answer} />
        {answer.value.comment ? (
          <Text style={[a.flex_1, a.text_sm, a.leading_snug, t.atoms.text_contrast_medium, {minWidth: 160}]} numberOfLines={compact ? 2 : undefined}>
            “{answer.value.comment}”
          </Text>
        ) : null}
        <Button label="Withdraw your answer" variant="ghost" color="secondary" size="tiny" onPress={() => store.deleteRecord(answer.uri)}>
          <ButtonText>Withdraw</ButtonText>
        </Button>
      </View>
    )
  }

  const answerWith = (yes: boolean) => {
    if (ask.kind === 'badge') {
      store.createRecord(BADGE_RESPONSE, {badgeAward: ask.award, response: yes ? 'accepted' : 'rejected', createdAt: now()})
    } else {
      store.createRecord(ACK, {
        subject: ask.subject,
        ...(ask.context ? {context: {$type: 'com.atproto.repo.strongRef', ...ask.context}} : {}),
        acknowledged: yes,
        ...(comment.trim() ? {comment: comment.trim()} : {}),
        createdAt: now(),
      })
    }
    setCommenting(false)
    setComment('')
  }
  const [yesWord, noWord] = ask.kind === 'badge' ? ['Accept', 'Reject'] : ['Acknowledge', 'Reject']
  return (
    <View style={[a.gap_sm]}>
      {commenting && ask.kind === 'acknowledgement' && (
        <Input label={propertyName('comment')} value={comment} onChangeText={setComment} placeholder={propertyName('comment')} multiline />
      )}
      <View style={[a.flex_row, a.flex_wrap, a.gap_sm, a.align_center]}>
        <Button label={yesWord} size="small" color="primary" onPress={() => answerWith(true)}>
          <ButtonIcon icon={CircleCheck} />
          <ButtonText>{yesWord}</ButtonText>
        </Button>
        <Button label={noWord} size="small" color="secondary" onPress={() => answerWith(false)}>
          <ButtonIcon icon={CircleX} />
          <ButtonText>{noWord}</ButtonText>
        </Button>
        {ask.kind === 'acknowledgement' && !commenting && (
          <Button label="Add a comment" size="small" variant="ghost" color="secondary" onPress={() => setCommenting(true)}>
            <ButtonText>Add a comment</ButtonText>
          </Button>
        )}
      </View>
    </View>
  )
}
