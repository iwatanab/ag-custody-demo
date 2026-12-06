/**
 * Explore's search (docs/PRINCIPLES.md, 7, 8 and 11). With a query, accounts
 * first, then records grouped by type in documentation order, three of each
 * until asked for all. Without one, the network's work, the most recently
 * active first (never by how much was written about it), then recent
 * searches, the metrics measured and the accounts on the network. The map,
 * records by date, measurements and collections are Explore's other views.
 */
import {useEffect, useMemo, useState} from 'react'
import {View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, useBreakpoints, useGutters, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonText} from '#/components/Button'
import {ChevronRight, Clock, Close, Search as SearchIcon, typeIcon} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {Input} from '#/components/Input'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {ActivityClaimItem} from '#/hypercert/ActivityClaimItem'
import {FollowButton} from '#/hypercert/FollowButton'
import {Sparkbars} from '#/hypercert/MeasurementSeries'
import {RecordRow} from '#/hypercert/RecordRow'
import {Section} from '#/hypercert/Section'
import {TYPE_ORDER, typeName} from '#/lexicon'
import {accountHref, type AtRecord, parseAtUri} from '#/lib/at'
import {formatNumber} from '#/lib/format'
import {metricGroups} from '#/lib/scope'
import {matches} from '#/lib/search'
import {readNow, read, write} from '#/state/storage'
import {IS_WEB} from '#/env'
import {claimSpan, WorkCard} from '#/hypercert/WorkCard'
import {networkWork} from '#/lib/involvement'
import {ExploreViews} from '#/shell/ExploreViews'
import {useStore} from '#/state/store'

const RECENT_KEY = 'search.recent'
const SHOWN = 3

function useRecentSearches(): [string[], (q: string) => void, () => void] {
  const [recent, setRecent] = useState<string[]>(() => readNow<string[]>(RECENT_KEY) ?? [])
  useEffect(() => {
    if (!IS_WEB) read<string[]>(RECENT_KEY).then(v => v && setRecent(v))
  }, [])
  const add = (q: string) => {
    const next = [q, ...recent.filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 8)
    setRecent(next)
    write(RECENT_KEY, next)
  }
  const clear = () => {
    setRecent([])
    write(RECENT_KEY, [])
  }
  return [recent, add, clear]
}

function AccountRow({did, first}: {did: string; first?: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const profile = store.profile(did)?.value
  return (
    <View style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}>
      <Link to={accountHref(did)} label={store.displayName(did)} style={[a.flex_1, a.flex_row, a.align_center, a.gap_md, {minWidth: 0}]}>
        {({hovered}) => (
          <>
            <Avatar image={profile?.avatar} size={42} colorKey={did} name={store.displayName(did)} />
            <View style={[a.flex_1, {minWidth: 0}]}>
              <Text style={[a.text_md, a.font_semi_bold, hovered && a.underline]} numberOfLines={1}>
                {store.displayName(did)}
              </Text>
              <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
                @{store.handle(did)}
              </Text>
              {profile?.description ? (
                <Text style={[a.text_sm, a.leading_snug, a.pt_2xs]} numberOfLines={1}>
                  {profile.description}
                </Text>
              ) : null}
            </View>
          </>
        )}
      </Link>
      <FollowButton did={did} size="small" />
    </View>
  )
}

function ResultGroup({collection, records}: {collection: string; records: AtRecord[]}) {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const [all, setAll] = useState(false)
  const shown = all ? records : records.slice(0, SHOWN)
  return (
    <Section title={typeName(collection, records.length)} count={records.length} icon={typeIcon(collection)} flush>
      <View>
        {shown.map((r, i) =>
          collection === 'org.hypercerts.claim.activity' ? (
            <ActivityClaimItem key={r.uri} record={r} first={i === 0} />
          ) : (
            <RecordRow key={r.uri} record={r} first={i === 0} showType={false} />
          ),
        )}
        {records.length > SHOWN && !all ? (
          <View style={[gutters, a.py_sm, a.border_t, t.atoms.border_contrast_low]}>
            <Button label={`See all ${records.length} ${typeName(collection, records.length).toLowerCase()}`} size="small" variant="ghost" color="primary" onPress={() => setAll(true)}>
              <ButtonText>{`See all ${records.length}`}</ButtonText>
            </Button>
          </View>
        ) : null}
      </View>
    </Section>
  )
}

/** Search without a query: the network's work, then where else to start. */
function Landing({recent, onPick, onClear}: {recent: string[]; onPick: (q: string) => void; onClear: () => void}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const accounts = store.accounts.filter(d => d !== store.viewer)
  const metrics = useMemo(() => metricGroups(store.list('org.hypercerts.context.measurement')).slice(0, 6), [store])
  const work = useMemo(() => networkWork(store.viewer, store), [store])
  const [allWork, setAllWork] = useState(false)
  const span = useMemo(() => claimSpan(work.map(w => w.record)), [work])
  const shownWork = allWork ? work : work.slice(0, 5)
  return (
    <View>
      {work.length > 0 && (
        <Section title="Work" count={work.length} caption="newest activity first" flush first>
          <View>
            {shownWork.map((w, i) => (
              <WorkCard key={w.record.uri} work={w} owner={store.viewer} first={i === 0} span={span} />
            ))}
            {work.length > shownWork.length ? (
              <View style={[gutters, a.py_sm, a.border_t, t.atoms.border_contrast_low]}>
                <Button label={`See all ${work.length} pieces of work`} size="small" variant="ghost" color="primary" onPress={() => setAllWork(true)}>
                  <ButtonText>{`See all ${work.length}`}</ButtonText>
                </Button>
              </View>
            ) : null}
          </View>
        </Section>
      )}
      {recent.length > 0 && (
        <Section title="Recent searches" flush>
          <View style={[gutters, a.flex_row, a.flex_wrap, a.gap_xs, a.pb_md]}>
            {recent.map(q => (
              <Button key={q} label={`Search for ${q}`} size="small" color="secondary" onPress={() => onPick(q)}>
                <Clock size="sm" style={t.atoms.text_contrast_medium} />
                <ButtonText>{q}</ButtonText>
              </Button>
            ))}
            <Button label="Clear recent searches" size="small" variant="ghost" color="secondary" onPress={onClear}>
              <Close size="sm" style={t.atoms.text_contrast_medium} />
              <ButtonText>Clear</ButtonText>
            </Button>
          </View>
        </Section>
      )}
      {metrics.length > 0 && (
        <Section title={typeName('org.hypercerts.context.measurement', 2)} flush>
          <View>
            {metrics.map((g, i) => (
              <Link
                key={`${g.metric} ${g.unit}`}
                to={`/measurements?metric=${encodeURIComponent(g.metric)}&unit=${encodeURIComponent(g.unit)}&of=${encodeURIComponent(parseAtUri(g.records[0].uri).repo)}`}
                label={`${g.metric}: ${g.records.length} ${typeName('org.hypercerts.context.measurement', g.records.length).toLowerCase()}`}
                style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_md, i > 0 && [a.border_t, t.atoms.border_contrast_low]]}
                hoverStyle={t.atoms.bg_contrast_25}>
                <View style={[a.flex_1, {minWidth: 0}]}>
                  <Text style={[a.text_md, a.font_semi_bold]} numberOfLines={1}>
                    {g.metric}
                  </Text>
                  <Text style={[a.text_sm, t.atoms.text_contrast_medium, {fontVariant: ['tabular-nums']}]} numberOfLines={1}>
                    {g.ratio ? `${formatNumber(String(g.min))}–${formatNumber(String(g.max))}` : formatNumber(String(Math.round(g.total * 100) / 100))} {g.unit} ·{' '}
                    {g.records.length}
                  </Text>
                </View>
                <Sparkbars values={g.values} />
              </Link>
            ))}
            <Link
              to="/measurements"
              label={`Every metric: ${typeName('org.hypercerts.context.measurement', 2)}`}
              style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_sm, a.border_t, t.atoms.border_contrast_low]}
              hoverStyle={t.atoms.bg_contrast_25}>
              <Text style={[a.flex_1, a.text_md, {color: tones(t).link}]}>Every metric</Text>
              <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />
            </Link>
          </View>
        </Section>
      )}
      <Section title="Accounts" count={accounts.length} flush>
        <View>
          {accounts.map((d, i) => (
            <AccountRow key={d} did={d} first={i === 0} />
          ))}
        </View>
      </Section>
    </View>
  )
}

export function SearchScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{q?: string}>()
  const {gtMobile} = useBreakpoints()
  const [q, setQ] = useState(String(params.q ?? ''))
  const [recent, remember, clearRecent] = useRecentSearches()
  const query = q.trim()
  const accounts = useMemo(() => {
    if (query.length < 2) return []
    const words = query.toLowerCase().split(/\s+/)
    return store.accounts.filter(d => {
      const text = `${store.displayName(d)} ${store.handle(d)} ${store.profile(d)?.value.description ?? ''}`.toLowerCase()
      return words.every(w => text.includes(w))
    })
  }, [query, store])
  const groups = useMemo(() => {
    if (query.length < 2) return []
    const by = new Map<string, AtRecord[]>()
    for (const r of store.records) {
      if (!matches(r.value, query, store.displayName(parseAtUri(r.uri).repo))) continue
      const c = parseAtUri(r.uri).collection
      if (!by.has(c)) by.set(c, [])
      by.get(c)!.push(r)
    }
    const order = (c: string) => (TYPE_ORDER.indexOf(c) < 0 ? 999 : TYPE_ORDER.indexOf(c))
    return [...by.entries()].sort((x, y) => order(x[0]) - order(y[0]))
  }, [query, store])
  const total = groups.reduce((s, g) => s + g[1].length, 0) + accounts.length
  // A search that found something, and was left standing, is remembered.
  useEffect(() => {
    if (query.length < 2 || !total) return
    const id = setTimeout(() => remember(query), 1500)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, total])

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Explore</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <ExploreViews />
        <View style={[gutters, a.py_md, a.gap_sm]}>
          <Input
            label="Search accounts and records"
            icon={SearchIcon}
            placeholder="Search accounts and records"
            value={q}
            onChangeText={setQ}
            // On phones the keyboard would cover the explore page.
            autoFocus={IS_WEB && gtMobile}
            returnKeyType="search"
            onSubmitEditing={() => query.length >= 2 && remember(query)}
          />
          {query.length >= 2 ? (
            <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{total ? `${total} ${total === 1 ? 'result' : 'results'}` : `Nothing matches “${query}”.`}</Text>
          ) : null}
        </View>
        {query.length < 2 ? (
          <Landing recent={recent} onPick={setQ} onClear={clearRecent} />
        ) : (
          <>
            {accounts.length > 0 && (
              <Section title="Accounts" count={accounts.length} flush>
                <View>
                  {accounts.map((d, i) => (
                    <AccountRow key={d} did={d} first={i === 0} />
                  ))}
                </View>
              </Section>
            )}
            {groups.map(([c, rs]) => (
              <ResultGroup key={c} collection={c} records={rs} />
            ))}
          </>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
