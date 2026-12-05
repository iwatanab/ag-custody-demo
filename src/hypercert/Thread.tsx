/**
 * Answers, shown under the record they answer, as replies sit under a post:
 * acknowledgements of a record (and of its inclusion in a collection) and
 * responses to a badge award, by any account, oldest first. The signed-in
 * account is "you".
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {CircleCheck, CircleX, Thread} from '#/components/icons'
import {Text} from '#/components/Typography'
import {headline} from '#/hypercert/summary'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {type Store, useStore} from '#/state/store'

const ACK = 'org.hypercerts.context.acknowledgement'
const BADGE_RESPONSE = 'app.certified.badge.response'

/** Every answer to a record, oldest first. */
export function answersTo(store: Pick<Store, 'backlinks'>, uri: string): AtRecord[] {
  const seen = new Map<string, AtRecord>()
  for (const b of store.backlinks(uri)) {
    const type = b.record.value.$type
    if ((type === ACK && b.path.startsWith('subject')) || (type === BADGE_RESPONSE && b.path.startsWith('badgeAward'))) seen.set(b.record.uri, b.record)
  }
  return [...seen.values()].sort((x, y) => String(x.value.createdAt ?? '').localeCompare(String(y.value.createdAt ?? '')))
}

export const answerIsYes = (r: AtRecord) => (r.value.$type === BADGE_RESPONSE ? r.value.response === 'accepted' : r.value.acknowledged === true)

export function answerWord(r: AtRecord) {
  if (r.value.$type === BADGE_RESPONSE) return answerIsYes(r) ? 'Accepted' : 'Rejected'
  return answerIsYes(r) ? 'Acknowledged' : 'Rejected'
}

/** One line per answer: "↳ ✓ Acknowledged by you · “comment”". Plain text, so it can sit inside a link. */
export function AnswerLines({record, max = 3}: {record: AtRecord; max?: number}) {
  const t = useTheme()
  const store = useStore()
  const answers = answersTo(store, record.uri)
  if (!answers.length) return null
  const shown = answers.slice(-max)
  return (
    <View style={[a.gap_2xs]}>
      {answers.length > shown.length ? (
        <Text style={[a.text_xs, t.atoms.text_contrast_medium, {paddingLeft: 20}]}>{answers.length - shown.length} earlier answers</Text>
      ) : null}
      {shown.map(ans => {
        const yes = answerIsYes(ans)
        const Icon = yes ? CircleCheck : CircleX
        const color = yes ? tones(t).positiveText : tones(t).negativeText
        const {repo} = parseAtUri(ans.uri)
        const who = repo === store.viewer ? 'you' : store.displayName(repo)
        const context = ans.value.context?.uri ? store.get(ans.value.context.uri) : undefined
        return (
          <View key={ans.uri} style={[a.flex_row, a.align_start, a.gap_xs]}>
            <Thread size="sm" style={t.atoms.text_contrast_low} />
            <Icon size="sm" style={{color}} />
            <Text style={[a.flex_1, a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]} numberOfLines={2}>
              <Text style={[a.text_sm, a.font_semi_bold, {color}]}>{answerWord(ans)}</Text> by {who}
              {context ? ` (inclusion in ${headline(context)})` : ''}
              {ans.value.comment ? ` · “${ans.value.comment}”` : ''}
            </Text>
          </View>
        )
      })}
    </View>
  )
}
