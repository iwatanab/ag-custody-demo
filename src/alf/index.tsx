/**
 * The Application Layout Framework, ported from Bluesky's `src/alf` (MIT, see
 * NOTICE.md) on top of the published `@bsky.app/alf` package: atoms, tokens,
 * themes, breakpoints and gutters.
 */
import {createContext, type ReactNode, useContext, useMemo} from 'react'
import {type Theme} from '@bsky.app/alf'

import {themes, type ThemeName} from '#/alf/themes'

export {type TextStyleProp, type Theme, tokens, utils, type ViewStyleProp} from '@bsky.app/alf'
export {android, ios, native, platform, web} from '@bsky.app/alf'
export {atoms} from '#/alf/atoms'
export * from '#/alf/breakpoints'
export {applyFonts, MONO_FAMILY} from '#/alf/fonts'
export {themes, type ThemeName} from '#/alf/themes'
export {useGutters} from '#/alf/useGutters'

type Alf = {themeName: ThemeName; theme: Theme}

const Context = createContext<Alf>({themeName: 'light', theme: themes.light})

export function ThemeProvider({theme, children}: {theme: ThemeName; children: ReactNode}) {
  const value = useMemo(() => ({themeName: theme, theme: themes[theme]}), [theme])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAlf() {
  return useContext(Context)
}

export function useTheme() {
  return useContext(Context).theme
}

/** Picks a value by theme name, as `select` does in Bluesky's ALF. */
export function select<T>(name: ThemeName, values: Record<ThemeName, T>): T {
  return values[name]
}
