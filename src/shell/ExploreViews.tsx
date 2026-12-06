/**
 * Explore's chrome, shared by its views (docs/PRINCIPLES.md, 10 and 11).
 *
 * `ExploreViews` puts the views side by side: search, the map, records by
 * date, measurements and collections. No one of them suits all work (not
 * every piece of work has a place or a number), so none is a tab of its own;
 * each is one press from the others. A view that takes a scope (`?of=` a
 * record, a collection or an account) keeps it when you switch.
 *
 * `ExploreScope` says, in one line under the header, which scope a view is
 * showing, and links to it.
 */
import {ScrollView, View} from 'react-native'
import {useLocalSearchParams, usePathname} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {ChevronRight} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {typeName} from '#/lexicon'
import {isDid, parseAtUri} from '#/lib/at'
import {routes} from '#/lib/routes'
import {headline} from '#/lib/summary'
import {useStore} from '#/state/store'

export function ExploreViews() {
  const t = useTheme()
  const path = usePathname()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{of?: string}>()
  const of = params.of ? String(params.of) : undefined
  const views = [
    {path: routes.search(), label: 'Search', to: routes.search()},
    {path: routes.map(), label: 'Map', to: routes.map({of})},
    {path: routes.byDate(), label: 'By date', to: routes.byDate({of})},
    {path: routes.measurements(), label: typeName('org.hypercerts.context.measurement', 2), to: routes.measurements({of})},
    {path: routes.collections(), label: typeName('org.hypercerts.collection', 2), to: routes.collections()},
  ]
  return (
    <View style={[a.border_b, t.atoms.border_contrast_low]} role="navigation" aria-label="Explore views">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[gutters, a.py_sm, a.gap_xs]}>
        {views.map(v => {
          const current = path === v.path
          return (
            <Link
              key={v.path}
              to={v.to}
              label={`Explore: ${v.label}`}
              selected={current}
              here={current}
              style={[
                a.rounded_full,
                a.border,
                a.justify_center,
                {paddingHorizontal: 14, minHeight: 34},
                current ? {backgroundColor: t.palette.contrast_900, borderColor: t.palette.contrast_900} : t.atoms.border_contrast_low,
              ]}
              hoverStyle={current ? undefined : t.atoms.bg_contrast_25}>
              <Text style={[a.text_sm, a.font_semi_bold, current ? t.atoms.text_inverted : t.atoms.text_contrast_high]} numberOfLines={1}>
                {v.label}
              </Text>
            </Link>
          )
        })}
      </ScrollView>
    </View>
  )
}

/** The scope a view is showing (a record, a collection or an account), in one line that links to it. */
export function ExploreScope({target}: {target: string}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const account = isDid(target)
  const record = account ? undefined : store.get(target)
  const label = account ? store.displayName(target) : record ? headline(record) : target
  const kind = account ? 'Repo' : typeName(parseAtUri(target).collection)
  return (
    <Link
      to={account ? routes.account(target) : routes.record(target)}
      label={`${kind}: ${label}`}
      style={[gutters, a.py_sm, a.flex_row, a.align_center, a.gap_sm, a.border_b, t.atoms.border_contrast_low]}
      hoverStyle={t.atoms.bg_contrast_25}>
      {account ? <Avatar image={store.profile(target)?.value.avatar} size={20} colorKey={target} name={label} /> : null}
      <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{kind}</Text>
      <Text style={[a.text_sm, a.font_semi_bold, a.flex_1]} numberOfLines={1}>
        {label}
      </Text>
      <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />
    </Link>
  )
}
