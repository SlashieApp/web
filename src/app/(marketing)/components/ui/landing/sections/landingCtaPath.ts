import type { AppLocale } from '@/i18n/locales'
import { withLocale } from '@/i18n/navigation'

/** Who is looking at the landing: the browser has a session cookie or not. */
export type LandingSession = 'guest' | 'signedIn'

/**
 * Where a landing call to action goes (bare path, no locale). A guest signs
 * up first and carries the page on as `next`; a visitor who already has a
 * session goes straight there, not to a sign-up form they do not need.
 */
export function landingCtaPath(next: string, session: LandingSession): string {
  if (session === 'signedIn') return next
  return `/register?next=${encodeURIComponent(next)}`
}

/** A call to action's two links, localized. The page's HTML has the guest's. */
export type LandingCtaLinks = {
  /** Where a guest goes. */
  href: string
  /** Where a visitor with a session goes. Default: the guest's link. */
  signedInHref?: string
}

/** Both links to `next` (`LandingCtaLink` picks one in the browser). */
export function landingCtaLinks(
  locale: AppLocale,
  next: string,
): Required<LandingCtaLinks> {
  return {
    href: withLocale(locale, landingCtaPath(next, 'guest')),
    signedInHref: withLocale(locale, landingCtaPath(next, 'signedIn')),
  }
}
