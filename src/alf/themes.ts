import {createThemes, DEFAULT_PALETTE, DEFAULT_SUBDUED_PALETTE} from '@bsky.app/alf'

/** Bluesky's three themes, built from the published default palettes. */
const DEFAULT_THEMES = createThemes({
  defaultPalette: DEFAULT_PALETTE,
  subduedPalette: DEFAULT_SUBDUED_PALETTE,
})

export const themes = {
  light: DEFAULT_THEMES.light,
  dim: DEFAULT_THEMES.dim,
  dark: DEFAULT_THEMES.dark,
}
export type ThemeName = keyof typeof themes
