/**
 * The desktop right rail, after Bluesky's `src/view/shell/desktop/RightNav.tsx`
 * (MIT, see NOTICE.md): fixed beside the center column, 300px wide (250px at
 * the offset breakpoint), with search and short lists: what waits for your
 * answer (or else the work of yours with the latest activity), accounts that
 * write about your work, your repo and your collections.
 */
import {useState} from 'react'
import {View} from 'react-native'
import {usePathname, useRouter} from 'expo-router'

import {atoms as a, useGutters, useLayoutBreakpoints, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Divider} from '#/components/Divider'
import {Search} from '#/components/icons'
import {Input} from '#/components/Input'
import {CENTER_COLUMN_OFFSET} from '#/components/Layout/const'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {FollowButton} from '#/hypercert/FollowButton'
import {typeName} from '#/lexicon'
import {parseAtUri} from '#/lib/at'
import {TIE_LABEL, workOf} from '#/lib/involvement'
import {isUnder, routes} from '#/lib/routes'
import {following} from '#/lib/social'
import {headline} from '#/lib/summary'
import {useStore} from '#/state/store'

export function RightNav() {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const gutters = useGutters([0, 'base', 0, 'wide'])
  const {centerColumnOffset} = useLayoutBreakpoints()
  const [q, setQ] = useState('')
  const path = usePathname()
  const width = centerColumnOffset ? 250 : 300
  const viewer = store.viewer
  const repo = store.repo(viewer)
  const counts = new Map<string, number>()
  for (const r of repo) counts.set(r.value.$type, (counts.get(r.value.$type) ?? 0) + 1)
  const top = [...counts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6)
  // Home already shows what waits and your work: the rail repeats neither there.
  const home = path === routes.home()
  const waiting = store.waiting()
  const latest = home ? [] : waiting.slice(0, 3)
  const work = home || waiting.length ? [] : workOf(viewer, store).slice(0, 3)
  const follows = following(store)
  const toFollow = [...new Set(store.inbound().map(n => parseAtUri(n.record.uri).repo))].filter(d => !follows.has(d) && d !== viewer).slice(0, 3)
  const mine = (uri: string) => uri.startsWith(`at://${viewer}/`)
  const collections = store
    .list('org.hypercerts.collection')
    .filter(c => mine(c.uri) || (c.value.items ?? []).some((i: any) => typeof i?.itemIdentifier?.uri === 'string' && mine(i.itemIdentifier.uri)))
    .slice(0, 4)

  const heading = (text: string, href?: string, more?: string) => (
    <View style={[a.flex_row, a.align_center, a.justify_between, a.pb_xs]}>
      <Text style={[a.text_md, a.font_semi_bold]}>{text}</Text>
      {href && (
        <Link to={href} label={more ?? 'See all'}>
          {({hovered}) => <Text style={[a.text_sm, {color: tones(t).link}, hovered && a.underline]}>{more ?? 'See all'}</Text>}
        </Link>
      )}
    </View>
  )

  return (
    <View
      style={[
        gutters,
        a.gap_lg,
        a.pr_2xs,
        // The rail starts where the search box does, also where the search screen hides it.
        a.pt_md,
        web({
          position: 'fixed',
          left: '50%',
          transform: [{translateX: 300 + (centerColumnOffset ? CENTER_COLUMN_OFFSET : 0)}],
          width: width + gutters.paddingLeft + 2,
          maxHeight: '100vh',
          overflowY: 'auto',
          scrollbarWidth: 'none',
        }),
      ]}>
      {/* Search has its own box on the search screen. */}
      <View style={[isUnder(path, routes.search()) && {display: 'none'}]}>
        <Input
          label="Search records"
          icon={Search}
          placeholder="Search records"
          value={q}
          onChangeText={setQ}
          returnKeyType="search"
          onSubmitEditing={() => router.push(routes.search(q))}
        />
      </View>

      {latest.length > 0 && (
        <View style={[a.gap_xs]}>
          {heading(`Needs your answer ${waiting.length}`, routes.home(), 'Answer')}
          {latest.map(n => {
            const {repo: author, collection} = parseAtUri(n.record.uri)
            return (
              <Link key={n.record.uri} to={routes.record(n.record.uri)} label={`${typeName(collection)} by ${store.displayName(author)}`} style={[a.py_xs]}>
                {({hovered}) => (
                  <View style={[a.flex_row, a.gap_sm, a.align_start]}>
                    <Avatar image={store.profile(author)?.value.avatar} size={28} colorKey={author} name={store.displayName(author)} />
                    <View style={[a.flex_1, {minWidth: 0}]}>
                      <Text style={[a.text_sm, a.leading_snug, hovered && a.underline]} numberOfLines={2}>
                        <Text style={[a.text_sm, a.font_semi_bold]}>{store.displayName(author)}</Text> · {typeName(collection).toLowerCase()}
                      </Text>
                      <Text style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
                        {headline(n.record)}
                      </Text>
                    </View>
                  </View>
                )}
              </Link>
            )
          })}
        </View>
      )}

      {work.length > 0 && (
        <View style={[a.gap_xs]}>
          {heading('Your work', routes.home(), 'Home')}
          {work.map(w => (
            <Link key={w.record.uri} to={routes.record(w.record.uri)} label={`${typeName(w.record.value.$type)}: ${headline(w.record)}`} style={[a.py_xs]}>
              {({hovered}) => (
                <View>
                  <Text style={[a.text_sm, a.font_medium, a.leading_snug, hovered && a.underline]} numberOfLines={2}>
                    {headline(w.record)}
                  </Text>
                  <Text style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
                    {w.ties.map(x => TIE_LABEL[x]).join(' · ')}
                  </Text>
                </View>
              )}
            </Link>
          ))}
        </View>
      )}

      {toFollow.length > 0 && (
        <>
          <Divider />
          <View style={[a.gap_sm]}>
            {heading('Accounts writing about yours')}
            {toFollow.map(d => (
              <View key={d} style={[a.flex_row, a.align_center, a.gap_sm]}>
                <Link to={routes.account(d)} label={store.displayName(d)} style={[a.flex_1, a.flex_row, a.align_center, a.gap_sm, {minWidth: 0}]}>
                  {({hovered}) => (
                    <>
                      <Avatar image={store.profile(d)?.value.avatar} size={28} colorKey={d} name={store.displayName(d)} />
                      <Text style={[a.text_sm, a.font_semi_bold, a.flex_1, hovered && a.underline]} numberOfLines={1}>
                        {store.displayName(d)}
                      </Text>
                    </>
                  )}
                </Link>
                <FollowButton did={d} size="tiny" />
              </View>
            ))}
          </View>
        </>
      )}

      <Divider />

      <View style={[a.gap_xs]}>
        {heading('Your repo', routes.account(viewer), `${repo.length} records`)}
        {top.map(([nsid, n]) => (
          <Link key={nsid} to={routes.account(viewer, {collection: nsid})} label={`${n} ${typeName(nsid, n)}`} style={[a.py_2xs]}>
            {({hovered}) => (
              <View style={[a.flex_row, a.justify_between, a.gap_sm]}>
                <Text style={[a.text_sm, hovered && a.underline]} numberOfLines={1}>
                  {typeName(nsid, n)}
                </Text>
                <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{n}</Text>
              </View>
            )}
          </Link>
        ))}
      </View>

      {collections.length > 0 && (
        <>
          <Divider />
          <View style={[a.gap_xs]}>
            {heading(typeName('org.hypercerts.collection', 2), routes.collections())}
            {collections.map(c => (
              <Link key={c.uri} to={routes.record(c.uri)} label={String(c.value.title)} style={[a.py_xs]}>
                {({hovered}) => (
                  <View>
                    <Text style={[a.text_sm, a.font_medium, hovered && a.underline]} numberOfLines={1}>
                      {c.value.title}
                    </Text>
                    <Text style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
                      {[c.value.type, mine(c.uri) ? 'yours' : `@${store.handle(parseAtUri(c.uri).repo)}`].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                )}
              </Link>
            ))}
          </View>
        </>
      )}

      <Divider />

      <View style={[a.gap_xs, a.pb_lg]}>
        <Text style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_medium]}>
          Signed in to this app’s demo PDS. Records are valid against @hypercerts-org/lexicon 2.1.0.
        </Text>
        <View style={[a.flex_row, a.gap_sm]}>
          <Link to={routes.lexicons()} label="Lexicons">
            {({hovered}) => <Text style={[a.text_xs, t.atoms.text_contrast_medium, hovered && a.underline]}>Lexicons</Text>}
          </Link>
          <Link to={routes.settings()} label="Settings">
            {({hovered}) => <Text style={[a.text_xs, t.atoms.text_contrast_medium, hovered && a.underline]}>Settings</Text>}
          </Link>
        </View>
      </View>
    </View>
  )
}
