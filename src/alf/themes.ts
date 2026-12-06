/**
 * Bluesky's three themes, light, dim and dark, built by `@bsky.app/alf` from
 * its published default palettes. Light is the default (src/lib/appearance.ts).
 * Every colour in the app comes from these palettes, through `t.atoms`,
 * `t.palette` or `tones(t)` (src/alf/tones.ts).
 */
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
