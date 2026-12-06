/**
 * What others wrote about an account and its records (docs/PRINCIPLES.md, 2,
 * 6 and 8): grouped by who wrote it, the most recent group first, each record
 * with the account's answer where the lexicons give one. A profile's record
 * of what is said about it, signed by whoever said it; the app adds no
 * verdict. Records that only use the account's records (a tag, a location, a
 * cited measurement) are counted apart, because use says nothing about it.
 */
import {useState} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonText} from '#/components/Button'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {RecordRow} from '#/hypercert/RecordRow'
import {Section} from '#/hypercert/Section'
import {typeName} from '#/lexicon'
import {type AtRecord} from '#/lib/at'
import {formatDate, formatRelative} from '#/lib/format'
import {routes} from '#/lib/routes'
import {useStore} from '#/state/store'

const SHOWN = 3

/** Counts by type, in words: "12 measurements, 1 attachment". */
export function countsInWords(records: AtRecord[]) {
  const by = new Map<string, number>()
  for (const r of records) by.set(r.value.$type, (by.get(r.value.$type) ?? 0) + 1)
  return [...by.entries()]
    .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
    .map(([type, n]) => `${n} ${typeName(type, n).toLowerCase()}`)
    .join(', ')
}

function AuthorGroup({author, records, first}: {author: string; records: AtRecord[]; first: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const [all, setAll] = useState(false)
  const shown = all ? records : records.slice(0, SHOWN)
  const latest = String(records[0]?.value.createdAt ?? '')
  return (
    <View style={[!first && [a.border_t, t.atoms.border_contrast_low]]}>
      <Link
        to={routes.account(author)}
        label={`${store.displayName(author)}: ${countsInWords(records)}`}
        style={[gutters, a.pt_md, a.pb_xs, a.flex_row, a.align_center, a.gap_sm]}
        hoverStyle={t.atoms.bg_contrast_25}>
        {({hovered}) => (
          <>
            <Avatar image={store.profile(author)?.value.avatar} size={32} colorKey={author} name={store.displayName(author)} />
            <View style={[a.flex_1, {minWidth: 0}]}>
              <Text style={[a.text_md, a.font_semi_bold, hovered && a.underline]} numberOfLines={1}>
                {store.displayName(author)}
              </Text>
              <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1} accessibilityLabel={`${countsInWords(records)}, latest ${formatDate(latest)}`}>
                {countsInWords(records)} · {formatRelative(latest)}
              </Text>
            </View>
          </>
        )}
      </Link>
      {shown.map(r => (
        <RecordRow key={r.uri} record={r} first />
      ))}
      {records.length > shown.length ? (
        <View style={[gutters, a.pb_md]}>
          <Button label={`Show all ${records.length} from ${store.displayName(author)}`} size="small" variant="ghost" color="primary" onPress={() => setAll(true)}>
            <ButtonText>{`Show all ${records.length}`}</ButtonText>
          </Button>
        </View>
      ) : null}
    </View>
  )
}

export function AboutList({did, about}: {did: string; about: {about: {author: string; records: AtRecord[]}[]; uses: AtRecord[]}}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const [allUses, setAllUses] = useState(false)
  const own = did === store.viewer
  const name = own ? 'you' : store.displayName(did)
  const uses = allUses ? about.uses : about.uses.slice(0, SHOWN)
  return (
    <View>
      <Text style={[gutters, a.pt_md, a.pb_xs, a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
        {about.about.length
          ? `What other accounts wrote about ${own ? 'you and your records' : `${name} and its records`}, by who wrote it, the most recent first.`
          : `No other account has written about ${own ? 'your records' : `${name}’s records`} yet.`}
      </Text>
      {about.about.map((g, i) => (
        <AuthorGroup key={g.author} author={g.author} records={g.records} first={i === 0} />
      ))}
      {about.uses.length > 0 && (
        <Section
          title={`Uses of ${own ? 'your' : `${name}’s`} records`}
          count={about.uses.length}
          caption={new Set(about.uses.map(r => r.value.$type)).size > 1 ? countsInWords(about.uses) : `${typeName(about.uses[0].value.$type, about.uses.length)} that use them`}
          flush>
          <View>
            {uses.map((r, i) => (
              <RecordRow key={r.uri} record={r} first={i === 0} />
            ))}
            {about.uses.length > uses.length ? (
              <View style={[gutters, a.py_sm, a.border_t, t.atoms.border_contrast_low]}>
                <Button label={`Show all ${about.uses.length} uses`} size="small" variant="ghost" color="primary" onPress={() => setAllUses(true)}>
                  <ButtonText>{`Show all ${about.uses.length}`}</ButtonText>
                </Button>
              </View>
            ) : null}
          </View>
        </Section>
      )}
    </View>
  )
}
