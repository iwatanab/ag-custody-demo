import {useColorScheme, View} from 'react-native'
import {SafeAreaProvider} from 'react-native-safe-area-context'
import {useFonts} from 'expo-font'
import {Stack} from 'expo-router'
import {StatusBar} from 'expo-status-bar'

import {atoms as a, ThemeProvider, themes, useTheme} from '#/alf'
import {IS_ANDROID, IS_WEB} from '#/env'
import {Shell} from '#/shell/Shell'
import {ShellProvider, themeFor, useShell} from '#/shell/context'
import {StoreProvider} from '#/state/store'

/**
 * Inter, registered as Bluesky registers it: on web by `@font-face` in
 * `public/index.html`; on iOS one variable family per style; on Android one
 * family per weight. Development builds also embed them (see app.json).
 */
const NATIVE_FONTS: Record<string, number> = IS_ANDROID
  ? {
      'Inter-Regular': require('../../assets/fonts/inter/Inter-Regular.otf'),
      'Inter-Italic': require('../../assets/fonts/inter/Inter-Italic.otf'),
      'Inter-Medium': require('../../assets/fonts/inter/Inter-Medium.otf'),
      'Inter-MediumItalic': require('../../assets/fonts/inter/Inter-MediumItalic.otf'),
      'Inter-SemiBold': require('../../assets/fonts/inter/Inter-SemiBold.otf'),
      'Inter-SemiBoldItalic': require('../../assets/fonts/inter/Inter-SemiBoldItalic.otf'),
      'Inter-Bold': require('../../assets/fonts/inter/Inter-Bold.otf'),
      'Inter-BoldItalic': require('../../assets/fonts/inter/Inter-BoldItalic.otf'),
    }
  : {
      InterVariable: require('../../assets/fonts/inter/InterVariable.ttf'),
      InterVariableItalic: require('../../assets/fonts/inter/InterVariable-Italic.ttf'),
    }

function Themed() {
  const scheme = useColorScheme()
  const {colorMode, darkTheme} = useShell()
  const name = themeFor(colorMode, darkTheme, scheme)
  return (
    <ThemeProvider theme={name}>
      <StatusBar style={name === 'light' ? 'dark' : 'light'} />
      <Frame />
    </ThemeProvider>
  )
}

function Frame() {
  const t = useTheme()
  return (
    <Shell>
      <Stack screenOptions={{headerShown: false, contentStyle: t.atoms.bg, animation: IS_WEB ? 'none' : 'default'}} />
    </Shell>
  )
}

export default function RootLayout() {
  const [loaded] = useFonts(IS_WEB ? {} : NATIVE_FONTS)
  if (!loaded && !IS_WEB) return <View style={[a.flex_1, {backgroundColor: themes.light.atoms.bg.backgroundColor}]} />
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ShellProvider>
          <Themed />
        </ShellProvider>
      </StoreProvider>
    </SafeAreaProvider>
  )
}
