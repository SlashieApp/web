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
