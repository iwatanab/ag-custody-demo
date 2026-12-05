import {createContext, type ReactNode, useContext, useMemo, useState} from 'react'

import {type ThemeName} from '#/alf'
import {IS_WEB} from '#/env'

type ColorMode = 'system' | 'light' | 'dark'
type DarkTheme = 'dim' | 'dark'

type ShellState = {
  drawerOpen: boolean
  setDrawerOpen: (open: boolean) => void
  /** Height of the phone bottom bar, so scroll views can clear it. */
  footerHeight: number
  setFooterHeight: (h: number) => void
  colorMode: ColorMode
  setColorMode: (m: ColorMode) => void
  darkTheme: DarkTheme
  setDarkTheme: (t: DarkTheme) => void
}

const Ctx = createContext<ShellState>({
  drawerOpen: false,
  setDrawerOpen: () => {},
  footerHeight: 0,
  setFooterHeight: () => {},
  colorMode: 'system',
  setColorMode: () => {},
  darkTheme: 'dim',
  setDarkTheme: () => {},
})

/** Appearance choices persist in the browser on web, and for the session on native. */
function persisted<T extends string>(key: string, fallback: T): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => {
    if (!IS_WEB) return fallback
    try {
      return (globalThis.localStorage?.getItem(key) as T | null) ?? fallback
    } catch {
      return fallback
    }
  })
  const save = (next: T) => {
    set(next)
    if (IS_WEB) {
      try {
        globalThis.localStorage?.setItem(key, next)
      } catch {}
    }
  }
  return [v, save]
}

export function ShellProvider({children}: {children: ReactNode}) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [footerHeight, setFooterHeight] = useState(0)
  const [colorMode, setColorMode] = persisted<ColorMode>('appearance.colorMode', 'system')
  const [darkTheme, setDarkTheme] = persisted<DarkTheme>('appearance.darkTheme', 'dim')
  const value = useMemo(
    () => ({drawerOpen, setDrawerOpen, footerHeight, setFooterHeight, colorMode, setColorMode, darkTheme, setDarkTheme}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drawerOpen, footerHeight, colorMode, darkTheme],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useShell = () => useContext(Ctx)
export const useShellLayout = () => ({footerHeight: useContext(Ctx).footerHeight})
export const useSetDrawerOpen = () => useContext(Ctx).setDrawerOpen

export function themeFor(colorMode: ColorMode, darkTheme: DarkTheme, scheme: 'light' | 'dark' | null | undefined): ThemeName {
  const mode = colorMode === 'system' ? (scheme ?? 'light') : colorMode
  return mode === 'dark' ? darkTheme : 'light'
}
