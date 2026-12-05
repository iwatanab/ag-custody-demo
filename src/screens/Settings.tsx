/**
 * Appearance, as in Bluesky's settings: a colour mode (system, light, dark)
 * and which dark theme to use (dim or dark).
 */
import {Pressable, View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import * as Layout from '#/components/Layout'
import {H2, Text} from '#/components/Typography'
import {useShell} from '#/shell/context'

function Segmented<T extends string>({label, options, value, onChange}: {label: string; options: {value: T; label: string}[]; value: T; onChange: (v: T) => void}) {
  const t = useTheme()
  return (
    <View style={[a.gap_sm]}>
      <Text style={[a.text_sm, a.font_medium, t.atoms.text_contrast_medium]}>{label}</Text>
      <View accessibilityRole="radiogroup" style={[a.flex_row, a.rounded_full, a.p_2xs, t.atoms.bg_contrast_50, a.gap_2xs]}>
        {options.map(o => {
          const selected = o.value === value
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{checked: selected}}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={[a.flex_1, a.align_center, a.rounded_full, a.py_sm, selected && [t.atoms.bg, t.atoms.shadow_sm]]}>
              <Text style={[a.text_sm, selected ? [a.font_semi_bold, t.atoms.text] : [a.font_medium, t.atoms.text_contrast_medium]]}>{o.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export function SettingsScreen() {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const {colorMode, setColorMode, darkTheme, setDarkTheme} = useShell()
  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Settings</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[gutters, a.py_lg, a.gap_lg]}>
          <H2 style={[a.text_lg, a.font_semi_bold]}>Appearance</H2>
          <Segmented
            label="Color mode"
            value={colorMode}
            onChange={setColorMode}
            options={[
              {value: 'system', label: 'System'},
              {value: 'light', label: 'Light'},
              {value: 'dark', label: 'Dark'},
            ]}
          />
          <Segmented
            label="Dark theme"
            value={darkTheme}
            onChange={setDarkTheme}
            options={[
              {value: 'dim', label: 'Dim'},
              {value: 'dark', label: 'Dark'},
            ]}
          />
        </View>
        <View style={[gutters, a.py_lg, a.gap_sm, a.border_t, t.atoms.border_contrast_low]}>
          <H2 style={[a.text_lg, a.font_semi_bold]}>About this app</H2>
          <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]}>
            Every record shown is demo data held in the app. Each one is valid against @hypercerts-org/lexicon 2.1.0, and every strong reference
            carries the CID of the record it points at. Records you create stay on this device until the app reloads.
          </Text>
          <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
            The design system is ported from Bluesky&apos;s open-source app (MIT). Text is set in Inter (SIL Open Font License). Icons are Lucide (ISC).
          </Text>
        </View>
      </Layout.Content>
    </Layout.Screen>
  )
}
