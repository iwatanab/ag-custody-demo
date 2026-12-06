/**
 * A run of records from one account, as the inbox shows it (docs/PRINCIPLES.md,
 * 12): one line per record, each a link, with what it is about and your
 * answer; and "Acknowledge all", which answers every record of the run that
 * waits for one in a single press, with Undo.
 */
import {useState} from 'react'
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {ChevronDown, CircleCheck, CircleX} from '#/components/icons'
import {Link} from '#/components/Link'
import {useToast} from '#/components/Toast'
import {Text} from '#/components/Typography'
import {answerOf, askOf, awaits} from '#/hypercert/Responses'
import {answerIsYes, answerWord} from '#/hypercert/Thread'
import {typeName} from '#/lexicon'
import {type AtRecord, isAtUri, parseAtUri} from '#/lib/at'
import {ACKNOWLEDGEMENT as ACK, aboutTargets} from '#/lib/relations'
import {routes} from '#/lib/routes'
import {headline} from '#/lib/summary'
import {type Store, useStore} from '#/state/store'

/** The first record a record is about (src/lib/relations.ts), if it is on the network. */
export function aboutOf(record: AtRecord, store: Pick<Store, 'get'>): AtRecord | undefined {
  for (const t of aboutTargets(record)) {
    const r = isAtUri(t) ? store.get(t) : undefined
    if (r && r.uri !== record.uri) return r
  }
  return undefined
}

/** One line per record of a group, each a link, with what it is about when that differs. */
export function GroupRows({records, about}: {records: AtRecord[]; about?: AtRecord}) {
  const t = useTheme()
  const store = useStore()
  const [open, setOpen] = useState(false)
  const shown = open ? records : records.slice(0, 3)
  return (
    <View style={[a.rounded_md, a.border, t.atoms.border_contrast_low, a.overflow_hidden]}>
      {shown.map((r, i) => {
        const of = about ? undefined : aboutOf(r, store)
        const ask = askOf(r, store)
        const answer = ask ? answerOf(ask, store) : undefined
        return (
          <Link
            key={r.uri}
            to={routes.record(r.uri)}
            label={`${typeName(parseAtUri(r.uri).collection)}: ${headline(r)}`}
            style={[a.px_md, a.py_sm, a.gap_2xs, i > 0 && [a.border_t, t.atoms.border_contrast_low]]}
            hoverStyle={t.atoms.bg_contrast_25}>
            <Text style={[a.text_sm, a.font_medium, a.leading_snug]} numberOfLines={2}>
              {headline(r)}
            </Text>
            {of || answer ? (
              <View style={[a.flex_row, a.align_center, a.gap_xs, a.flex_wrap]}>
                {answer ? answerIsYes(answer) ? <CircleCheck size="xs" style={t.atoms.text_contrast_medium} /> : <CircleX size="xs" style={t.atoms.text_contrast_medium} /> : null}
                <Text style={[a.text_xs, t.atoms.text_contrast_medium, a.flex_shrink]} numberOfLines={1}>
                  {[answer ? `${answerWord(answer)} by you` : '', of ? `about ${headline(of)}` : ''].filter(Boolean).join(' · ')}
                </Text>
              </View>
            ) : null}
          </Link>
        )
      })}
      {records.length > 3 ? (
        <Button
          label={open ? 'Show fewer' : `Show all ${records.length}`}
          variant="ghost"
          color="secondary"
          size="small"
          shape="rectangular"
          style={[a.border_t, t.atoms.border_contrast_low, {borderRadius: 0}]}
          onPress={() => setOpen(v => !v)}>
          <ButtonText>{open ? 'Show fewer' : `Show all ${records.length}`}</ButtonText>
          <ButtonIcon icon={ChevronDown} />
        </Button>
      ) : null}
    </View>
  )
}

/** "Acknowledge all": one press answers every record of a group that waits for an answer. */
export function AnswerAll({records}: {records: AtRecord[]}) {
  const store = useStore()
  const toast = useToast()
  const open = records.filter(r => {
    const ask = askOf(r, store)
    return ask && awaits(r, store) && !answerOf(ask, store)
  })
  if (open.length < 2) return null
  const badge = askOf(open[0], store)?.kind === 'badge'
  const word = badge ? 'Accept' : 'Acknowledge'
  return (
    <View style={[a.flex_row]}>
      <Button
        label={`${word} all ${open.length}`}
        size="small"
        color="primary"
        onPress={() => {
          const cp = store.checkpoint()
          const now = new Date().toISOString()
          const written: string[] = []
          for (const r of open) {
            const ask = askOf(r, store)!
            const rec =
              ask.kind === 'badge'
                ? store.createRecord('app.certified.badge.response', {
                    badgeAward: ask.award,
                    response: 'accepted',
                    createdAt: now,
                  })
                : store.createRecord(ACK, {
                    subject: ask.subject,
                    ...(ask.context
                      ? {
                          context: {
                            $type: 'com.atproto.repo.strongRef',
                            ...ask.context,
                          },
                        }
                      : {}),
                    acknowledged: true,
                    createdAt: now,
                  })
            written.push(rec.uri)
          }
          toast.show(`${open.length} ${badge ? 'accepted' : 'acknowledged'}`, {
            label: 'Undo',
            onPress: () => store.revert(cp, written),
          })
        }}>
        <ButtonIcon icon={CircleCheck} />
        <ButtonText>{`${word} all ${open.length}`}</ButtonText>
      </Button>
    </View>
  )
}
