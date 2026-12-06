/**
 * The phone's compose button, as Bluesky's: a round primary button above the
 * bottom bar's right end, on the screens where reading happens. Writing
 * screens, the map (whose controls sit there) and Settings go without it.
 */
import {Pressable, View} from 'react-native'
import {usePathname, useRouter} from 'expo-router'

import {atoms as a, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Plus} from '#/components/icons'
import {routes} from '#/lib/routes'
import {useShellLayout} from '#/state/shell'

const HIDDEN = [/^\/new/, /\/edit$/, /^\/locations/, /^\/settings/, /^\/messages/]

export function ComposeButton() {
  const t = useTheme()
  const router = useRouter()
  const path = usePathname()
  const {footerHeight} = useShellLayout()
  if (HIDDEN.some(re => re.test(path))) return null
  return (
    <View pointerEvents="box-none" style={[a.absolute, {right: 16, bottom: footerHeight + 16, zIndex: 30}, web({position: 'fixed'})]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New record"
        onPress={() => router.push(routes.compose())}
        style={({pressed, hovered}: any) => [
          a.rounded_full,
          a.align_center,
          a.justify_center,
          t.atoms.shadow_md,
          {width: 56, height: 56, backgroundColor: pressed || hovered ? tones(t).primarySolidHover : tones(t).primarySolid},
        ]}>
        <Plus size="xl" style={{color: t.palette.white}} />
      </Pressable>
    </View>
  )
}
