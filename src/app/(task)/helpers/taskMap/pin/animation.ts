import { sdlMotion } from '@/theme/styles'

/**
 * Map pins move on the shared SDL tokens (FE-620): a pin answering a hover
 * or a selection is everyday feedback, so it decelerates in 200ms.
 */
export const PIN_EASE = sdlMotion.easing.decelerate
export const PIN_ANIM_MS = Number.parseInt(sdlMotion.duration.moderate, 10)
export const PIN_ANIM = `${PIN_ANIM_MS}ms ${PIN_EASE}`

/** Gap between pill and dot when the pill is visible. */
export const PIN_STACK_GAP_PX = 6
/** Space between the expanded popup and the dot (larger = further away). */
export const POPUP_ABOVE_DOT_PX = 4

export const HOVER_OPEN_DELAY_MS = 120
export const HOVER_CLOSE_DELAY_MS = 160

export function pinMotionEnabled(): boolean {
  if (typeof window === 'undefined') return true
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** CSS `transition` value, or `none` when motion is reduced. */
export function pinTransition(motion: boolean, properties: string[]): string {
  if (!motion) return 'none'
  return properties.map((p) => `${p} ${PIN_ANIM}`).join(', ')
}
