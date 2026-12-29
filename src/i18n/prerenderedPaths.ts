import type { AppLocale } from './locales'

/**
 * The public pages made once per language, at build time, and served from the
 * cache (web#888). Each has its page at `src/app/(marketing)/[locale]<path>`:
 * `src/proxy.ts` sends `/home` to `/en/home` and `/zh-hk/home` to itself, so a
 * page reads its language from its route and never from the request.
 *
 * Bare paths, with no locale slug. `next.config.ts` reads this too, so nothing
 * here may need the `@/` alias.
 */
export const PRERENDERED_PATHS = [
  '/home',
  '/pricing',
  '/cookies',
  '/terms',
  '/privacy',
  '/help/safety',
] as const

/**
 * The route of the stored copy for a bare path (no locale slug), or `null` for
 * a page that is made for each request. `/home/` is answered like `/home`, as
 * everywhere else on the site.
 */
export function prerenderedRoute(
  path: string,
  locale: AppLocale,
): string | null {
  const bare = path.replace(/\/$/, '')
  return (PRERENDERED_PATHS as readonly string[]).includes(bare)
    ? `/${locale}${bare}`
    : null
}
