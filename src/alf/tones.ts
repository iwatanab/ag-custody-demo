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
 * Marks an element as showing a record's own colours or images (on web, a
 * `data-content` attribute), so scripts/critique.py does not judge it
 * against the theme.
 */
export const RECORD_CONTENT = {dataSet: {content: 'true'}} as {}
