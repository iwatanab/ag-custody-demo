/**
 * Explore's views, side by side (docs/PRINCIPLES.md, 10 and 11): search,
 * the map, records by date, measurements and collections. No one of them
 * suits all work (not every piece of work has a place or a number), so none
 * is a tab of its own; each is one press from the others. A view that takes a
 * scope (`?of=` a record, a collection or an account) keeps it when you
 * switch.
 */
import {ScrollView, View} from 'react-native'
import {useLocalSearchParams, usePathname} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {typeName} from '#/lexicon'

export function ExploreViews() {
  const t = useTheme()
  const path = usePathname()
  const gutters = useGutters([0, 'base'])
  const {of} = useLocalSearchParams<{of?: string}>()
  const scope = of ? `?of=${encodeURIComponent(String(of))}` : ''
  const views = [
    {path: '/search', label: 'Search', to: '/search'},
    {path: '/locations', label: 'Map', to: `/locations${scope}`},
    {path: '/timeline', label: 'By date', to: `/timeline${scope}`},
    {path: '/measurements', label: typeName('org.hypercerts.context.measurement', 2), to: `/measurements${scope}`},
    {path: '/collections', label: typeName('org.hypercerts.collection', 2), to: '/collections'},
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
