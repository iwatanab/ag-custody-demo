/**
 * The app frame's own state, shared by the shell and the layout components:
 * whether the drawer is open, how tall the phone tab bar is (so scroll views
 * and docked composers clear it), and the appearance the person chose, kept
 * on the device. No record lives here.
 */
import {createContext, type ReactNode, useContext, useEffect, useMemo, useState} from 'react'

import {IS_WEB} from '#/env'
import {type ColorMode, type DarkTheme, DEFAULT_COLOR_MODE, DEFAULT_DARK_THEME} from '#/lib/appearance'
import {read, readNow, write} from '#/state/storage'

export {themeFor} from '#/lib/appearance'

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
  colorMode: DEFAULT_COLOR_MODE,
  setColorMode: () => {},
  darkTheme: DEFAULT_DARK_THEME,
  setDarkTheme: () => {},
})

/** Appearance choices persist on the device: localStorage on web, AsyncStorage on native. */
function persisted<T extends string>(key: string, fallback: T): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => readNow<T>(key) ?? fallback)
  useEffect(() => {
    if (!IS_WEB) read<T>(key).then(saved => saved && set(saved))
  }, [key])
  const save = (next: T) => {
    set(next)
    write(key, next)
  }
  return [v, save]
}

export function ShellProvider({children}: {children: ReactNode}) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [footerHeight, setFooterHeight] = useState(0)
  const [colorMode, setColorMode] = persisted<ColorMode>('appearance.colorMode', DEFAULT_COLOR_MODE)
  const [darkTheme, setDarkTheme] = persisted<DarkTheme>('appearance.darkTheme', DEFAULT_DARK_THEME)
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

