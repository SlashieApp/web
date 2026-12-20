import { stripLocalePrefix } from '@/i18n/navigation'

/** The two auth pages that share the wave shell (FE-664). */
export type AuthEntry = 'login' | 'register'

/**
 * How the page content arrives: the splash reveal on the first visit, then
 * from the side you are heading to when switching between Log in and Sign up.
 */
export type AuthEnter = 'reveal' | 'forward' | 'back'

const ENTRY_PATHS: Record<string, AuthEntry> = {
  '/login': 'login',
  '/register': 'register',
}

/** Log in or Sign up for a pathname (with or without a locale prefix), else null. */
export function authEntryFor(pathname: string | null): AuthEntry | null {
  if (!pathname) return null
  const path = stripLocalePrefix(pathname).replace(/\/+$/, '') || '/'
  return ENTRY_PATHS[path] ?? null
}

/** Sign up sits to the right of Log in: going there moves forward. */
export function enterFor(to: AuthEntry): Exclude<AuthEnter, 'reveal'> {
  return to === 'register' ? 'forward' : 'back'
}

/**
 * How long the logo holds the centre of the splash before the sheet rises,
 * so the opening reads as a moment rather than a flicker. Reduced motion
 * skips it.
 */
export const SPLASH_HOLD_MS = 550

export type WavePathOptions = {
  /** viewBox width. */
  width: number
  /** viewBox height; the shape is filled down to it. */
  height: number
  /** Whole sine periods across the width (whole numbers tile seamlessly). */
  periods: number
  /** Distance from the wave's middle line to its crest. */
  amplitude: number
  /** y of the wave's middle line. */
  baseline: number
  /** Phase in radians, to offset one band from the next. */
  phase?: number
  /** Straight segments per period; 32 is smooth at any width we draw. */
  segmentsPerPeriod?: number
}

const round = (n: number) => Math.round(n * 10) / 10

/**
 * A sine edge filled down to the bottom of the box, as an SVG path. With whole
 * `periods` the left and right ends meet at the same height, so a band twice
 * the frame wide can slide by half its width and loop without a seam.
 */
export function wavePath({
  width,
  height,
  periods,
  amplitude,
  baseline,
  phase = 0,
  segmentsPerPeriod = 32,
}: WavePathOptions): string {
  const segments = Math.max(1, Math.round(periods * segmentsPerPeriod))
  const points: string[] = []
  for (let i = 0; i <= segments; i++) {
    const x = (width * i) / segments
    const y =
      baseline +
      amplitude * Math.sin((2 * Math.PI * periods * i) / segments + phase)
    points.push(`${round(x)} ${round(y)}`)
  }
  return `M${points.join('L')}L${width} ${height}L0 ${height}Z`
}
