/**
 * After Bluesky's `src/view/com/pager/TabBar.web.tsx` (MIT, see NOTICE.md):
 * semibold 15px labels, a 3px primary indicator under the selected one, and a
 * hairline under the bar. Scrolls sideways when the tabs do not fit.
 */
import {useState} from 'react'
import {Pressable, ScrollView, View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'

export type Tab = {key: string; label: string; count?: number}

export function TabBar({tabs, selected, onSelect}: {tabs: Tab[]; selected: string; onSelect: (key: string) => void}) {
  const t = useTheme()
  return (
    <View role="tablist" style={[a.border_b, t.atoms.border_contrast_low, t.atoms.bg]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[{paddingHorizontal: 6}]}>
        {tabs.map(tab => (
          <TabItem key={tab.key} tab={tab} selected={tab.key === selected} onPress={() => onSelect(tab.key)} />
        ))}
      </ScrollView>
    </View>
  )
}

function TabItem({tab, selected, onPress}: {tab: Tab; selected: boolean; onPress: () => void}) {
  const t = useTheme()
  const [hovered, setHovered] = useState(false)
  return (
    <Pressable
      role="tab"
      accessibilityRole="tab"
      accessibilityState={{selected}}
      accessibilityLabel={tab.count !== undefined ? `${tab.label}, ${tab.count}` : tab.label}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[{paddingTop: 10, paddingHorizontal: 10}, hovered && t.atoms.bg_contrast_25]}>
      <View style={[{paddingBottom: 10 + 3}]}>
        <Text style={[a.text_md, a.font_semi_bold, selected ? t.atoms.text : t.atoms.text_contrast_medium]} numberOfLines={1}>
          {tab.label}
          {tab.count !== undefined ? <Text style={[a.text_md, a.font_normal, t.atoms.text_contrast_medium]}>{` ${tab.count}`}</Text> : null}
        </Text>
        {selected && (
          <View style={[a.absolute, a.left_0, a.right_0, a.rounded_full, {bottom: 0, height: 3, backgroundColor: t.palette.primary_500}]} />
        )}
      </View>
    </Pressable>
  )
}
