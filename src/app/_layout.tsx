/**
 * The root of the app: fonts, the session, the theme, then, once signed in,
 * the providers every screen reads (the store of records, the account's
 * conversations, toasts and menus) and the shell around the routes. Every
 * other file in src/app is a route that renders one screen from src/screens.
 */
import {useEffect} from 'react'
import {useColorScheme, View} from 'react-native'
import {SafeAreaProvider} from 'react-native-safe-area-context'
import {useFonts} from 'expo-font'
import {DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider} from 'expo-router'
import {StatusBar} from 'expo-status-bar'

import {atoms as a, ThemeProvider, themes, useTheme} from '#/alf'
import {MenuProvider} from '#/components/Menu'
import {ToastProvider} from '#/components/Toast'
import {IS_ANDROID, IS_WEB} from '#/env'
import {SignInScreen} from '#/screens/SignIn'
import {Shell} from '#/shell/Shell'
import {ShellProvider, themeFor, useShell} from '#/state/shell'
import {SpacesProvider} from '#/state/spaces'
import {SessionProvider, StoreProvider, useSession} from '#/state/store'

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
  // On web the page itself takes the theme too, so the canvas around and
  // below the app, the scrollbars and form controls match it whatever the
  // operating system's setting (public/index.html sets it before load).
  useEffect(() => {
    if (!IS_WEB) return
    const root = document.documentElement
    root.className = `theme--${name}`
    root.style.backgroundColor = themes[name].atoms.bg.backgroundColor as string
    root.style.colorScheme = name === 'light' ? 'light' : 'dark'
  }, [name])
  return (
    <ThemeProvider theme={name}>
      <StatusBar style={name === 'light' ? 'dark' : 'light'} />
      <Frame />
    </ThemeProvider>
  )
}

/**
 * Signed out, the app is the sign-in screen. Signed in, it is the shell and
 * the routes, acting as the signed-in account.
 */
function Frame() {
  const t = useTheme()
  const {session, ready} = useSession()
  if (!ready) return <View style={[a.flex_1, t.atoms.bg]} />
  if (!session) return <SignInScreen />
  // The navigator draws its own background behind each screen; it takes the
  // app's theme, not React Navigation's default light grey.
  const base = t.scheme === 'dark' ? DarkTheme : DefaultTheme
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: t.atoms.bg.backgroundColor as string,
      card: t.atoms.bg.backgroundColor as string,
      text: t.atoms.text.color as string,
      border: t.palette.contrast_100,
      primary: t.palette.primary_500,
    },
  }
  return (
    <StoreProvider key={session.did} viewer={session.did}>
      <SpacesProvider>
        <NavigationThemeProvider value={navigationTheme}>
          <ToastProvider>
            <MenuProvider>
              <Shell>
                <Stack screenOptions={{headerShown: false, contentStyle: t.atoms.bg, animation: IS_WEB ? 'none' : 'default'}} />
              </Shell>
            </MenuProvider>
          </ToastProvider>
        </NavigationThemeProvider>
      </SpacesProvider>
    </StoreProvider>
  )
}

export default function RootLayout() {
  const [loaded] = useFonts(IS_WEB ? {} : NATIVE_FONTS)
  if (!loaded && !IS_WEB) return <View style={[a.flex_1, {backgroundColor: themes.light.atoms.bg.backgroundColor}]} />
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <ShellProvider>
          <Themed />
        </ShellProvider>
      </SessionProvider>
    </SafeAreaProvider>
  )
}
