/**
 * The desktop right rail, after Bluesky's `src/view/shell/desktop/RightNav.tsx`
 * (MIT, see NOTICE.md): fixed beside the center column, 300px wide (250px at
 * the offset breakpoint), with search and short lists.
 */
import {useState} from 'react'
import {View} from 'react-native'
import {type Href, useRouter} from 'expo-router'

import {atoms as a, useGutters, useLayoutBreakpoints, useTheme, web} from '#/alf'
import {Divider} from '#/components/Divider'
import {Search} from '#/components/icons'
import {CENTER_COLUMN_OFFSET} from '#/components/Layout/const'
import {Link} from '#/components/Link'
import {TextField} from '#/components/TextField'
import {Text} from '#/components/Typography'
import {TagPill} from '#/hypercert/Pills'
import {typeName} from '#/lexicon'
import {lexiconHref, recordHref} from '#/lib/at'
import {useStore} from '#/state/store'

export function RightNav() {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const gutters = useGutters([0, 'base', 0, 'wide'])
  const {centerColumnOffset} = useLayoutBreakpoints()
  const [q, setQ] = useState('')
  const width = centerColumnOffset ? 250 : 300
  const tags = store.list('org.hypercerts.workscope.tag')
  const collections = store.list('org.hypercerts.collection').slice(0, 5)
  const accounts = new Set(store.records.map(r => r.uri.split('/')[2])).size

  return (
    <View
      style={[
        gutters,
        a.gap_lg,
        a.pr_2xs,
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
      <View style={[a.pt_md]}>
        <TextField
          label="Search records"
          icon={Search}
          placeholder="Search records"
          value={q}
          onChangeText={setQ}
          returnKeyType="search"
          onSubmitEditing={() => router.push(`/search?q=${encodeURIComponent(q)}` as Href)}
        />
      </View>

      {tags.length > 0 && (
        <View style={[a.gap_sm]}>
          <Text style={[a.text_md, a.font_semi_bold]}>{typeName('org.hypercerts.workscope.tag', 2)}</Text>
          <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
            {tags.map(tag => (
              <TagPill key={tag.uri} tag={tag} />
            ))}
          </View>
        </View>
      )}

      <Divider />

      <View style={[a.gap_xs]}>
        <Text style={[a.text_md, a.font_semi_bold, a.pb_xs]}>{typeName('org.hypercerts.collection', 2)}</Text>
        {collections.map(c => (
          <Link key={c.uri} to={recordHref(c.uri)} label={String(c.value.title)} style={[a.py_xs]}>
            {({hovered}) => (
              <View>
                <Text style={[a.text_sm, a.font_medium, hovered && a.underline]} numberOfLines={1}>
                  {c.value.title}
                </Text>
                <Text style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
                  {[c.value.type, `${(c.value.items ?? []).length} items`].filter(Boolean).join(' · ')}
                </Text>
              </View>
            )}
          </Link>
        ))}
      </View>

      <Divider />

      <View style={[a.gap_xs, a.pb_lg]}>
        <Text style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_low]}>
          {store.records.length} records in {accounts} repos. Demo data, valid against @hypercerts-org/lexicon 2.1.0.
        </Text>
        <View style={[a.flex_row, a.gap_sm]}>
          <Link to={lexiconHref('org.hypercerts.claim.activity')} label="Lexicons">
            {({hovered}) => <Text style={[a.text_xs, t.atoms.text_contrast_medium, hovered && a.underline]}>Lexicons</Text>}
          </Link>
          <Link to="/settings" label="Settings">
            {({hovered}) => <Text style={[a.text_xs, t.atoms.text_contrast_medium, hovered && a.underline]}>Settings</Text>}
          </Link>
        </View>
      </View>
    </View>
  )
}
