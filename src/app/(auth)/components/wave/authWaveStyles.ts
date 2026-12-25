import type { SystemStyleObject } from '@chakra-ui/react'

import { COMPACT_MQ, SHORT_MQ } from '@/theme/breakpoints'
import { safeArea } from '@/theme/safeArea'
import { sdlMotion } from '@/theme/styles'
import { BRAND_WAVE_EDGE_PX } from '@ui'

/**
 * The dark header's height. On a phone it is a share of the screen (about a
 * third on Log in, a quarter on Sign up); in the desktop frame it is fixed,
 * so the card never stretches. Each floor fits the logo or Back row, the
 * title, a two-line subtitle and the clear strip over the sheet's curve
 * (FE-668). Below `lg` the wave fills the screen, so the header is also taller
 * by what a phone keeps at the top (its notch or island).
 */
const belowNotch = (height: string) => `calc(${height} + ${safeArea.top})`

const HEADER = {
  login: { base: belowNotch('clamp(224px, 32dvh, 280px)'), lg: '252px' },
  register: { base: belowNotch('clamp(196px, 24dvh, 224px)'), lg: '212px' },
} as const

/**
 * Log in on a short window (a phone held sideways): the logo row 64, a gap 8,
 * the title and one line of subtitle about 60, and the 48 clear strip. It
 * leaves more of the form on screen.
 */
const SHORT_LOGIN_HEADER = belowNotch('180px')
/** The logo or Back row and 8 under it: the title never gets closer. */
const UNDER_LOGO = belowNotch('72px')
const UNDER_BACK = belowNotch('64px')

/**
 * The column the other auth pages have (the status card's width), centred on a
 * wide phone or a tablet. In the `lg` frame the content is narrower already.
 */
const COLUMN = { maxW: '28rem', w: 'full', mx: 'auto' } as const

/**
 * Side padding below `lg`: the usual 24, or the notch of a phone held sideways
 * when that is wider. The framed card from `lg` is clear of it.
 */
const SIDE_PADDING = {
  paddingLeft: { base: `max(1.5rem, ${safeArea.left})`, lg: '{spacing.8}' },
  paddingRight: { base: `max(1.5rem, ${safeArea.right})`, lg: '{spacing.8}' },
} as const

/**
 * The sheet's curved edge is drawn over the bottom of the header, so the
 * title block stops this far above the sheet and never meets the crest.
 */
const HEADING_CLEAR_PX = BRAND_WAVE_EDGE_PX

const withEdge = (h: { base: string; lg: string }) => ({
  base: `calc(${h.base} + ${BRAND_WAVE_EDGE_PX}px)`,
  lg: `calc(${h.lg} + ${BRAND_WAVE_EDGE_PX}px)`,
})

/** The sheet rising and the logo settling (the splash reveal). */
const OPEN = `700ms ${sdlMotion.easing.push}`
/** Log in ↔ Sign up: the header, the crest and the bands moving together. */
const MORPH = `640ms ${sdlMotion.easing.travel}`
const BANDS_MORPH = `900ms ${sdlMotion.easing.travel}`
/** Logo and Back trading places. */
const SWAP = `${sdlMotion.duration.slow} ${sdlMotion.easing.standard}`

const REVEAL_ITEMS = 6
const revealDelays = Object.fromEntries(
  Array.from({ length: REVEAL_ITEMS }, (_, i) => [
    `& [data-auth-reveal] > *:nth-child(${i + 1})`,
    { '--reveal-i': `${i}` },
  ]),
)

const splash = '&[data-phase=splash]'
const open = '&[data-phase=open]'
const signUp = '&[data-entry=register]'

const reducedMotion = {
  '& [data-part=spacer], & [data-part=bands], & [data-part=bandGroup], & [data-part=edge], & [data-part=logo], & [data-part=back], & [data-part=heading]':
    { transition: `opacity ${sdlMotion.duration.base} linear` },
  [`${splash} [data-part=heading]`]: { transform: 'none' },
  '& [data-part=heading][data-enter=forward], & [data-part=heading][data-enter=back]':
    { animation: `fade-in ${sdlMotion.duration.base} linear` },
  [`${splash} [data-part=bands], ${splash} [data-part=bandGroup]`]: {
    transition: 'none',
  },
  [`${signUp}${open.slice(1)} [data-part=logo], & [data-part=back]`]: {
    transform: 'none',
  },
  '& [data-part=sheet]': {
    transition: `opacity ${sdlMotion.duration.base} linear`,
  },
  [`${splash} [data-part=sheet]`]: { transform: 'none', opacity: 0 },
  '& [data-part=content][data-enter=forward], & [data-part=content][data-enter=back]':
    { animation: `fade-in ${sdlMotion.duration.base} linear` },
  [`${open} [data-part=content][data-enter=reveal] [data-auth-reveal] > *, ${open} [data-part=content][data-enter=reveal] [data-auth-reveal-last], ${open} [data-part=links]`]:
    { animation: `fade-in ${sdlMotion.duration.base} linear` },
}

// Typed as one fixed key: a built-up `string` key would loosen the type of the
// whole sheet.
const shortWindowQuery =
  `@media ${COMPACT_MQ} and ${SHORT_MQ}` as '@media short'

/**
 * Log in and Sign up's shell (FE-664), keyed on the frame's data attributes:
 * `data-phase` (`splash` until the session is known, then `open`) and
 * `data-entry` (`login` or `register`). Only transforms, opacity and the
 * header's height move.
 */
export const authWaveFrameCss: SystemStyleObject = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  isolation: 'isolate',
  bg: 'wave.ink',
  color: 'text.default',

  '& [data-part=spacer]': {
    position: 'relative',
    zIndex: 1,
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    height: HEADER.login,
    // Where the title and subtitle wrap further (a narrow or short window),
    // the header grows to keep them under the logo or Back row.
    minHeight: 'min-content',
    paddingTop: { base: UNDER_LOGO, lg: 0 },
    ...SIDE_PADDING,
    pb: `${HEADING_CLEAR_PX}px`,
    transition: `height ${MORPH}`,
  },
  [`${signUp} [data-part=spacer]`]: {
    height: HEADER.register,
    paddingTop: { base: UNDER_BACK, lg: 0 },
  },

  // The bands, their glow and their drift are the brand wave's own
  // (`@/ui/BrandWave`); the shell only sizes and places them.
  '& [data-part=bands]': {
    zIndex: 0,
    height: withEdge(HEADER.login),
    transition: `height ${MORPH}`,
  },
  [`${signUp} [data-part=bands]`]: { height: withEdge(HEADER.register) },
  [`${splash} [data-part=bands]`]: {
    height: '100%',
    transition: `height ${OPEN}`,
  },

  '& [data-part=bandGroup]': {
    // How far up the bands sit is set by the title block (FE-668): the two
    // bright bands (brand, glow) must crest below it at every width, so the
    // white title and subtitle only ever lie on the ink, slate and the two
    // dark greens, where they keep AA contrast as the bands drift.
    transform: 'rotate(-7deg) translateY(-5%)',
    transition: `transform ${BANDS_MORPH}`,
  },
  [`${signUp} [data-part=bandGroup]`]: {
    transform: 'rotate(-4deg) translate(-8%, -10%)',
  },
  [`${splash} [data-part=bandGroup]`]: {
    transform: 'rotate(-16deg) translateY(-14%) scale(1.15)',
    transition: `transform ${OPEN}`,
  },

  // The title and subtitle: hidden on the splash, they fade up as the sheet
  // rises, and cross over with the morph between Log in and Sign up.
  '& [data-part=heading]': {
    // Bounded, so on a wide phone or tablet the text never runs out under
    // the bands' raised right side.
    ...COLUMN,
    transition: `opacity ${SWAP} 240ms, transform ${OPEN}`,
  },
  [`${splash} [data-part=heading]`]: {
    opacity: 0,
    transform: 'translateY(12px)',
    transition: 'none',
  },
  '& [data-part=heading][data-enter=forward]': {
    animation: `auth-wave-in-forward 480ms ${sdlMotion.easing.decelerate} 80ms backwards`,
  },
  '& [data-part=heading][data-enter=back]': {
    animation: `auth-wave-in-back 480ms ${sdlMotion.easing.decelerate} 80ms backwards`,
  },

  '& [data-part=logo]': {
    position: 'absolute',
    zIndex: 2,
    top: { base: `calc({spacing.5} + ${safeArea.top})`, lg: 6 },
    // Over the column's left edge, and clear of the notch.
    left: {
      base: `max(1.5rem, calc(50% - 14rem), ${safeArea.left})`,
      lg: '{spacing.8}',
    },
    transformOrigin: 'center',
    transition: `top ${OPEN}, left ${OPEN}, transform ${OPEN}, opacity ${SWAP}`,
  },
  [`${splash} [data-part=logo]`]: {
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%) scale(1.6)',
  },
  [`${signUp}${open.slice(1)} [data-part=logo]`]: {
    opacity: 0,
    transform: 'translateX(-12px)',
    pointerEvents: 'none',
  },

  '& [data-part=back]': {
    position: 'absolute',
    zIndex: 2,
    top: { base: `calc({spacing.3} + ${safeArea.top})`, lg: 4 },
    // 12 left of the column, so the arrow lines up with it.
    left: {
      base: `max(0.75rem, calc(50% - 14.75rem), ${safeArea.left})`,
      lg: '{spacing.5}',
    },
    opacity: 0,
    transform: 'translateX(12px)',
    pointerEvents: 'none',
    transition: `opacity ${SWAP}, transform ${SWAP}`,
  },
  [`${signUp}${open.slice(1)} [data-part=back]`]: {
    opacity: 1,
    transform: 'none',
    pointerEvents: 'auto',
  },

  '& [data-part=splashLabel]': {
    position: 'absolute',
    zIndex: 2,
    insetX: 0,
    top: 'calc(50% + 44px)',
    textAlign: 'center',
    fontSize: 'sm',
    color: 'text.onBrandMuted',
    opacity: 0,
    transition: `opacity ${SWAP}`,
  },
  [`${splash}[data-holding] [data-part=splashLabel]`]: { opacity: 1 },

  '& [data-part=sheet]': {
    position: 'relative',
    zIndex: 1,
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    bg: 'wave.sheet',
    ...SIDE_PADDING,
    pt: { base: 1, lg: 2 },
    pb: { base: `max(1.5rem, ${safeArea.bottom})`, lg: 7 },
    transition: `transform ${OPEN}`,
  },
  [`${splash} [data-part=sheet]`]: {
    transform: `translateY(calc(100% + ${BRAND_WAVE_EDGE_PX}px))`,
  },

  '& [data-part=edge]': {
    position: 'absolute',
    left: 0,
    bottom: 'calc(100% - 1px)',
    // Twice the frame wide, so sliding it by a quarter of its width moves
    // the crest across to the other side (Sign up).
    width: '200%',
    color: 'wave.sheet',
    transition: `transform ${MORPH}`,
  },
  [`${signUp} [data-part=edge]`]: { transform: 'translateX(-25%)' },

  '& [data-part=content]': { flex: 1, minW: 0, ...COLUMN },
  '& [data-part=links]': COLUMN,
  '& [data-part=content][data-enter=forward]': {
    animation: `auth-wave-in-forward 480ms ${sdlMotion.easing.decelerate} 80ms backwards`,
  },
  '& [data-part=content][data-enter=back]': {
    animation: `auth-wave-in-back 480ms ${sdlMotion.easing.decelerate} 80ms backwards`,
  },
  ...revealDelays,
  [`${open} [data-part=content][data-enter=reveal] [data-auth-reveal] > *`]: {
    animation: `auth-wave-rise 520ms ${sdlMotion.easing.decelerate} backwards`,
    animationDelay: 'calc(260ms + var(--reveal-i, 0) * 70ms)',
  },
  [`${open} [data-part=content][data-enter=reveal] [data-auth-reveal-last]`]: {
    animation: `auth-wave-rise 520ms ${sdlMotion.easing.decelerate} 470ms backwards`,
  },
  [`${open} [data-part=links]`]: {
    animation: 'fade-in 400ms linear 520ms backwards',
  },

  // Sign up's header is already short. The splash keeps the bands full height.
  [shortWindowQuery]: {
    '&[data-entry=login] [data-part=spacer]': { height: SHORT_LOGIN_HEADER },
    '&[data-entry=login][data-phase=open] [data-part=bands]': {
      height: `calc(${SHORT_LOGIN_HEADER} + ${BRAND_WAVE_EDGE_PX}px)`,
    },
  },

  // Reduced motion: nothing travels. The bands hold still (their own rule), the header and
  // the crest change at once, and the sheet and content fade in briefly.
  '@media (prefers-reduced-motion: reduce)': reducedMotion,
}
