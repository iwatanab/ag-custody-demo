/**
 * Ported from Bluesky's `src/alf/atoms.ts` (MIT, see NOTICE.md): the base
 * atoms from `@bsky.app/alf`, plus the app-level extras Bluesky adds.
 */
import {type StyleProp, type ViewStyle} from 'react-native'
import {atoms as baseAtoms, native, web} from '@bsky.app/alf'

const EASE = 'cubic-bezier(0.17, 0.73, 0.14, 1)'

export const atoms = {
  ...baseAtoms,

  /** Outermost components of screens, so they can fill the screen. */
  util_screen_outer: [web({minHeight: '100dvh'}), native({height: '100%'})] as StyleProp<ViewStyle>,

  bg_transparent: {backgroundColor: 'transparent'},
  aspect_square: {aspectRatio: 1},
  /** Bluesky's link-card ratio. */
  aspect_card: {aspectRatio: 1.91},

  transition_color: web({
    transitionProperty: 'color, background-color, border-color, text-decoration-color, fill, stroke',
    transitionTimingFunction: EASE,
    transitionDuration: '100ms',
  }),
  transition_transform: web({
    transitionProperty: 'transform',
    transitionTimingFunction: EASE,
    transitionDuration: '100ms',
  }),
  slide_in_left: web({animation: 'slideInLeft cubic-bezier(0.16, 1, 0.3, 1) 0.5s'}),
  slide_out_left: web({animation: 'slideOutLeft ease-in 0.15s', animationFillMode: 'forwards'}),
  fade_in: web({animation: 'fadeIn ease-out 0.15s'}),

  /** Visually hidden, still read by screen readers (web). */
  sr_only: web({
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  }),

  /** A line of text that is a target on its own, such as a lone link: 24px tall, the WCAG 2.5.8 minimum. */
  leading_target: {lineHeight: 24},

  /** Offsets fixed elements by half the scrollbar width, as Bluesky does. */
  scrollbar_offset: web({
    transform: [{translateX: 'calc(-1 * var(--removed-body-scroll-bar-size, 0px) / 2)'}],
  }) ?? {transform: []},
} as const
