/**
 * Appearance: what a device shows until its person chooses otherwise, and
 * which theme each choice gives. Pure, with tests. `public/index.html` paints
 * the same defaults before the app loads.
 */
export type ColorMode = 'system' | 'light' | 'dark'
export type DarkTheme = 'dim' | 'dark'

/** Light, whatever the operating system's setting, until Settings says otherwise. */
export const DEFAULT_COLOR_MODE: ColorMode = 'light'
export const DEFAULT_DARK_THEME: DarkTheme = 'dim'

export function themeFor(colorMode: ColorMode, darkTheme: DarkTheme, scheme: 'light' | 'dark' | null | undefined): 'light' | DarkTheme {
  const mode = colorMode === 'system' ? (scheme ?? 'light') : colorMode
  return mode === 'dark' ? darkTheme : 'light'
}
