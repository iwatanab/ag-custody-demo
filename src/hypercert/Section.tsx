/**
 * The block every record screen is built from (docs/PRINCIPLES.md, 7): a
 * hairline above, gutters at the sides, and a heading naming what it holds.
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {type Icon} from '#/components/icons'
import {H2, Text} from '#/components/Typography'

/**
 * A block of a record screen: a hairline above, gutters at the sides, and a
 * heading naming what it holds, with a count where it holds a list. `flush`
 * lets a list of rows run to the column's edges, as Bluesky's lists do.
 */
export function Section({
  title,
  count,
  icon: Icon,
  caption,
  action,
  children,
  first,
  flush,
}: {
  title: string
  count?: number
  icon?: Icon
  caption?: string
  action?: ReactNode
  children: ReactNode
  first?: boolean
  flush?: boolean
}) {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  return (
    <View style={[a.pt_lg, flush ? a.pb_xs : a.pb_lg, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}>
      <View style={[gutters, a.flex_row, a.align_center, a.gap_sm]}>
        {Icon && <Icon size="md" style={t.atoms.text_contrast_medium} />}
        <View style={[a.flex_1, a.flex_row, a.align_baseline, a.gap_xs, a.flex_wrap]}>
          <H2 style={[a.text_lg, a.font_semi_bold, a.leading_tight]}>{title}</H2>
          {count !== undefined && <Text style={[a.text_md, t.atoms.text_contrast_medium]}>{count}</Text>}
          {caption && <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{caption}</Text>}
        </View>
        {action}
      </View>
      <View style={[!flush && gutters]}>{children}</View>
    </View>
  )
}
