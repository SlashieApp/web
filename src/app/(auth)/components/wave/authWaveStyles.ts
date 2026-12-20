import type { SystemStyleObject } from '@chakra-ui/react'

import { sdlMotion } from '@/theme/styles'

import { AUTH_WAVE_EDGE_PX } from './AuthWaveBands'

/**
 * The dark header's height. On a phone it is a share of the screen (about a
 * third on Log in, a quarter on Sign up); in the desktop frame it is fixed,
 * so the card never stretches. Each floor fits the logo or Back row, the
 * title, a two-line subtitle and the clear strip over the sheet's curve
 * (FE-668).
 */
const HEADER = {
  login: { base: 'clamp(224px, 32dvh, 280px)', lg: '252px' },
  register: { base: 'clamp(196px, 24dvh, 224px)', lg: '212px' },
} as const

/**
 * The sheet's curved edge is drawn over the bottom of the header, so the
 * title block stops this far above the sheet and never meets the crest.
 */
const HEADING_CLEAR_PX = AUTH_WAVE_EDGE_PX

const withEdge = (h: { base: string; lg: string }) => ({
  base: `calc(${h.base} + ${AUTH_WAVE_EDGE_PX}px)`,
  lg: `calc(${h.lg} + ${AUTH_WAVE_EDGE_PX}px)`,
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
  '& [data-band]': { animation: 'none' },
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
    px: { base: 6, lg: 8 },
    pb: `${HEADING_CLEAR_PX}px`,
    transition: `height ${MORPH}`,
  },
  [`${signUp} [data-part=spacer]`]: { height: HEADER.register },

  '& [data-part=bands]': {
    position: 'absolute',
    insetX: 0,
    top: 0,
    zIndex: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    height: withEdge(HEADER.login),
    transition: `height ${MORPH}`,
  },
  [`${signUp} [data-part=bands]`]: { height: withEdge(HEADER.register) },
  [`${splash} [data-part=bands]`]: {
    height: '100%',
    transition: `height ${OPEN}`,
  },

  '& [data-part=glow]': {
    position: 'absolute',
    inset: 0,
    bgImage:
      'radial-gradient(70% 60% at 88% 0%, color-mix(in srgb, var(--chakra-colors-wave-brand) 20%, transparent), transparent 70%)',
  },

  '& [data-part=bandGroup]': {
    position: 'absolute',
    top: '-10%',
    bottom: '-30%',
    left: '-25%',
    right: '-25%',
    transformOrigin: 'center bottom',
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

  '& [data-band]': {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '200%',
    height: '100%',
    animationName: 'auth-wave-flow',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },

  // The title and subtitle: hidden on the splash, they fade up as the sheet
  // rises, and cross over with the morph between Log in and Sign up.
  '& [data-part=heading]': {
    // Bounded, so on a wide phone or tablet the text never runs out under
    // the bands' raised right side.
    maxW: '28rem',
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
    top: { base: 5, lg: 6 },
    left: { base: 6, lg: 8 },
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
    top: { base: 3, lg: 4 },
    left: { base: 3, lg: 5 },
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
    px: { base: 6, lg: 8 },
    pt: { base: 1, lg: 2 },
    pb: { base: 6, lg: 7 },
    transition: `transform ${OPEN}`,
  },
  [`${splash} [data-part=sheet]`]: {
    transform: `translateY(calc(100% + ${AUTH_WAVE_EDGE_PX}px))`,
  },

  '& [data-part=edge]': {
    position: 'absolute',
    left: 0,
    bottom: 'calc(100% - 1px)',
    width: '200%',
    height: `${AUTH_WAVE_EDGE_PX}px`,
    color: 'wave.sheet',
    transition: `transform ${MORPH}`,
  },
  [`${signUp} [data-part=edge]`]: { transform: 'translateX(-25%)' },

  '& [data-part=content]': { flex: 1, w: 'full', minW: 0 },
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

  // Reduced motion: nothing travels. The bands hold still, the header and
  // the crest change at once, and the sheet and content fade in briefly.
  '@media (prefers-reduced-motion: reduce)': reducedMotion,
}
