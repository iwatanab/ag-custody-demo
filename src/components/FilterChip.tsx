/**
 * A rounded chip that narrows a list; one is selected at a time. As a radio,
 * it says which option is checked; as a button, whether it is selected.
 */
import {Pressable} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'

export function FilterChip({label, selected, onPress, role = 'button'}: {label: string; selected: boolean; onPress: () => void; role?: 'button' | 'radio'}) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole={role}
      {...(role === 'radio' ? {'aria-checked': selected} : {'aria-selected': selected})}
      accessibilityLabel={label}
      onPress={onPress}
      style={({hovered}: any) => [
        a.rounded_full,
        a.border,
        {paddingHorizontal: 12, paddingVertical: 6},
        selected ? {backgroundColor: t.palette.contrast_900, borderColor: t.palette.contrast_900} : [t.atoms.border_contrast_low, hovered && t.atoms.bg_contrast_25],
      ]}>
      <Text style={[a.text_sm, a.font_medium, selected ? t.atoms.text_inverted : t.atoms.text_contrast_high]}>{label}</Text>
    </Pressable>
  )
}
