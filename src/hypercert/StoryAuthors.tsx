/**
 * Who has written about a piece of work, and what (docs/PRINCIPLES.md, 6, 7
 * and 8): one line per account, with its records about the work counted by
 * type and what its funding receipts add up to, the most recent first. A
 * collection's line counts what was written about its items too. Records
 * that only use the work are not counted, and the app adds no verdict: each
 * account's records are one press away, on its line and in the sections
 * below.
 */
import {useMemo} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {countsInWords} from '#/hypercert/AboutList'
import {Section} from '#/hypercert/Section'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {formatDate, formatNumber, formatRelative} from '#/lib/format'
import {workItem} from '#/lib/involvement'
import {routes} from '#/lib/routes'
import {fundingTotals} from '#/lib/scope'
import {useStore} from '#/state/store'

const RECEIPT = 'org.hypercerts.funding.receipt'

export function StoryAuthors({record, caption}: {record: AtRecord; caption?: string}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const groups = useMemo(() => {
    const by = new Map<string, AtRecord[]>()
    for (const r of workItem(record, [], store).activity) {
      const author = parseAtUri(r.uri).repo
      by.set(author, [...(by.get(author) ?? []), r])
    }
    return [...by.entries()].map(([author, records]) => ({author, records}))
  }, [record, store])
  if (!groups.length) return null
  return (
    <Section title="Who wrote about it" count={groups.length} caption={caption} flush>
      <View>
        {groups.map(({author, records}, i) => {
          const latest = String(records[0].value.createdAt ?? '')
          const funding = fundingTotals(records.filter(r => r.value.$type === RECEIPT))
            .map(f => `${formatNumber(String(f.amount))} ${f.currency}`)
            .join(', ')
          const what = [countsInWords(records), funding].filter(Boolean).join(' · ')
          return (
            <Link
              key={author}
              to={routes.account(author)}
              label={`${store.displayName(author)}: ${what}`}
              style={[gutters, a.py_sm, a.flex_row, a.align_center, a.gap_sm, i > 0 && [a.border_t, t.atoms.border_contrast_low]]}
              hoverStyle={t.atoms.bg_contrast_25}>
              <Avatar image={store.profile(author)?.value.avatar} size={32} colorKey={author} name={store.displayName(author)} />
              <View style={[a.flex_1, {minWidth: 0}]}>
                <Text style={[a.text_md, a.font_semi_bold]} numberOfLines={1}>
                  {author === store.viewer ? 'You' : store.displayName(author)}
                </Text>
                <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={2}>
                  {what}
                </Text>
              </View>
              <Text style={[a.text_sm, t.atoms.text_contrast_medium, a.flex_shrink_0]} accessibilityLabel={formatDate(latest)}>
                {formatRelative(latest)}
              </Text>
            </Link>
          )
        })}
      </View>
    </Section>
  )
}
