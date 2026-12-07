/**
 * Colours for text and solid fills that keep WCAG AA contrast in every theme.
 *
 * The dark palettes invert the scale, so the same step is lighter there:
 * primary_500 on the dim background is 3.97:1, and white on it 4.27:1. These
 * pick the step that passes, theme by theme (measured with scripts/critique.py).
 */
import {type Theme} from '@bsky.app/alf'

export function tones(t: Theme) {
  const p = t.palette
  const light = t.scheme === 'light'
  const dim = t.name === 'dim'
  return {
    /** Link and accent text on the background or contrast_25. */
    link: light ? p.primary_500 : p.primary_600,
    /** Solid primary fill behind white text, and its hover. */
    primarySolid: dim ? p.primary_400 : p.primary_500,
    primarySolidHover: light ? p.primary_600 : dim ? p.primary_300 : p.primary_400,
    /** Solid negative fill behind white text, and its hover. */
    negativeSolid: light ? p.negative_500 : p.negative_400,
    negativeSolidHover: light ? p.negative_600 : p.negative_300,
    /** Positive and negative words. */
    positiveText: light ? p.positive_700 : p.positive_500,
    negativeText: p.negative_600,
    /** A liked heart and its count: Bluesky's pink, at the step that passes. */
    like: light ? '#D61F69' : dim ? '#F472B6' : '#EC4899',
    /** A reposted record's icon and count. */
    repost: light ? p.positive_700 : p.positive_500,
  }
}

/**
 * Colours that do not follow the theme, because what they sit on does not.
 * Map imagery is dark in every theme, so shapes on it are white with a dark
 * casing; a board (`org.hyperboards.board`) draws its own colours, so a
 * label on it sits on a light plate.
 */
export const FIXED = {
  imagery: {
    /** Shapes, points and labels. */
    ink: '#FFFFFF',
    /** The outline under a line or a polygon's edge. */
    casing: 'rgba(0,0,0,0.55)',
    /** A polygon's fill. */
    wash: 'rgba(255,255,255,0.14)',
    /** The halo behind a label, and a point's ring. */
    halo: 'rgba(0,0,0,0.7)',
    /** The selected shape's outline. */
    selected: '#FFD84D',
    /** The backdrop shown while tiles load. */
    backdrop: '#20262C',
    /** The plate behind the attribution. */
    plate: 'rgba(0,0,0,0.55)',
  },
  board: {
    /** The plate behind a label on a board's own colours, and its ink. */
    plate: 'rgba(255,255,255,0.85)',
    ink: '#000000',
  },
}

/**
 * The scrims that dim the app behind what sits over it, as Bluesky draws
 * them: a menu shown as a sheet, and the drawer.
 */
export function scrims(t: Theme) {
  return {
    sheet: 'rgba(0, 0, 0, 0.35)',
    drawer: t.name === 'light' ? 'rgba(0, 57, 117, 0.1)' : t.name === 'dim' ? 'rgba(10, 13, 16, 0.8)' : 'rgba(1, 82, 168, 0.1)',
  }
}

/**
 * The colours of a named avatar with no image (an account, a contributor, a
 * badge): a hue drawn from its key (a DID or an AT-URI), pale with a dark
 * letter in the light theme and the reverse in the dark ones, so each keeps
 * one recognisable colour. A record shown by its type icon gets no hue
 * (src/components/Avatar.tsx).
 */
export function keyColors(hue: number, dark: boolean) {
  return {
    background: `hsl(${hue}, ${dark ? 30 : 55}%, ${dark ? 26 : 90}%)`,
    ink: `hsl(${hue}, ${dark ? 60 : 45}%, ${dark ? 78 : 32}%)`,
  }
}

/**
 * Marks an element as showing a record's own colours or images (on web, a
 * `data-content` attribute), so scripts/critique.py does not judge it
 * against the theme.
 */
export const RECORD_CONTENT = {dataSet: {content: 'true'}} as {}
