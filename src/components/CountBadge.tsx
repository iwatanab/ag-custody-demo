/**
 * A count in a pill, drawn as Bluesky draws the unread counts on its
 * navigation: white tabular numbers on the primary fill, "30+" past thirty.
 * On a nav icon (`icon`) it sits at the icon's top right, moving left when it
 * has two digits so it stays clear of the label; on a phone tab (`tab`) it
 * also wears a ring of the background colour, to read apart from the glyph;
 * beside a label (`inline`) it sits in the line. The count is also said in
 * the item's accessible name (`badgeLabel` in `src/shell/badges.ts`), so the
 * pill is hidden from screen readers and is never the only place it is given.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Text} from '#/components/Typography'

/** A count as the pill shows it. */
export const countText = (n: number) => (n > 30 ? '30+' : String(n))

export function CountBadge({count, place = 'inline'}: {count: number; place?: 'inline' | 'icon' | 'tab'}) {
  const t = useTheme()
  if (!count) return null
  const text = countText(count)
  const wide = text.length > 1
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={[
        a.rounded_full,
        a.align_center,
        a.justify_center,
        {minWidth: 16, paddingHorizontal: 4, paddingVertical: 1, backgroundColor: tones(t).primarySolid},
        place === 'icon' && [a.absolute, {top: -6, left: wide ? 8 : 12}],
        place === 'tab' && [a.absolute, {top: -7, left: wide ? 10 : 13, borderWidth: 2, borderColor: t.atoms.bg.backgroundColor}],
      ]}>
      <Text style={[a.text_xs, a.font_semi_bold, {color: t.palette.white, lineHeight: a.text_sm.fontSize, fontVariant: ['tabular-nums']}]}>{text}</Text>
    </View>
  )
}
