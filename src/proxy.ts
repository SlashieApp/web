import { type NextRequest, NextResponse } from 'next/server'

import {
  fetchWorkerProfileUserId,
  matchLegacyWorkerProfile,
  profileRedirectPath,
} from '@/app/helpers/legacyProfileRedirect'
import {
  type AppLocale,
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  isAppLocale,
} from '@/i18n/locales'
import { prerenderedRoute } from '@/i18n/prerenderedPaths'
import { APP_HOME, MARKETING_HOME } from '@/utils/appRoutes'
import { AUTH_COOKIE_NAME } from '@/utils/authCookie'

const PUBLIC_FILE = /\.[^/]+$/

function shouldSkip(pathname: string): boolean {
  if (pathname.startsWith('/_next')) return true
  if (pathname.startsWith('/api')) return true
  if (pathname === '/favicon.ico') return true
  if (pathname === '/robots.txt') return true
  if (pathname === '/sitemap.xml') return true
  if (PUBLIC_FILE.test(pathname)) return true
  return false
}

function hasAuthCookie(request: NextRequest): boolean {
  const value = request.cookies.get(AUTH_COOKIE_NAME)?.value?.trim()
  return Boolean(value)
}

/** Auth-aware entry destination (bare path, no locale slug). */
function entryDestination(
  request: NextRequest,
): typeof APP_HOME | typeof MARKETING_HOME {
  return hasAuthCookie(request) ? APP_HOME : MARKETING_HOME
}

/** A plain `URL`: `nextUrl` puts back the slash an address ended in. */
function rewriteTo(request: NextRequest, pathname: string): NextResponse {
  const url = new URL(request.url)
  url.pathname = pathname
  return NextResponse.rewrite(url)
}

function applyLocale(response: NextResponse, locale: AppLocale): NextResponse {
  response.headers.set(LOCALE_HEADER, locale)
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })
  return response
}

/**
 * 301 `/workers/[workerId]` (document id mapped through
 * `workerProfileRedirect`) onto `/profile/[userId]`.
 * A missing worker id is 404. A failed lookup falls through so the page can retry.
 */
async function redirectLegacyWorker(
  request: NextRequest,
  workerId: string,
  localePrefix: '' | '/zh-hk',
): Promise<NextResponse> {
  const lookup = await fetchWorkerProfileUserId(workerId)
  if (lookup.status === 'missing') {
    return new NextResponse('Profile unavailable', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    })
  }
  if (lookup.status !== 'ok') return localeProxy(request)
  const redirectUrl = request.nextUrl.clone()
  redirectUrl.pathname = profileRedirectPath(lookup.userId, localePrefix)
  return NextResponse.redirect(redirectUrl, 301)
}

/**
 * Locale slug routing (Next.js `proxy` — formerly `middleware`):
 * - Default locale (`en`) is unprefixed: `/search`, `/home`, …
 * - Non-default (`zh-hk`) keeps `/zh-hk/...` and rewrites to the bare path.
 * - The prerendered pages have one copy per language: `/home` rewrites to
 *   `/en/home`, and `/zh-hk/home` is served as it is (`PRERENDERED_PATHS`).
 * - Explicit `/en` and `/en/...` permanently redirect to the unprefixed path.
 * - `/` and `/zh-hk` are auth-aware: signed-in → `/search`, guest → `/home`.
 * - Legacy `/workers/[workerId]` URLs 301 to `/profile/[userId]`.
 */
export function proxy(
  request: NextRequest,
): NextResponse | Promise<NextResponse> {
  const { pathname } = request.nextUrl

  // slashie.app goes to www.slashie.app through a Cloudflare redirect rule only
  // (FE-616). Doing it here too would make a loop.

  if (shouldSkip(pathname)) {
    return NextResponse.next()
  }

  const legacy = matchLegacyWorkerProfile(pathname)
  if (legacy) {
    return redirectLegacyWorker(request, legacy.workerId, legacy.localePrefix)
  }

  return localeProxy(request)
}

function localeProxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl
  const segments = pathname.split('/')
  const maybeLocale = segments[1]

  if (isAppLocale(maybeLocale)) {
    const restSegments = segments.slice(2)
    const restPath =
      restSegments.length === 0 ? '/' : `/${restSegments.join('/')}`

    // Explicit `/en` / `/en/...` → permanent redirect to unprefixed path.
    // `/` then applies the auth-aware entry redirect.
    if (maybeLocale === DEFAULT_LOCALE) {
      const redirectUrl = request.nextUrl.clone()
      redirectUrl.pathname = restPath
      return NextResponse.redirect(redirectUrl, 308)
    }

    // Locale root `/zh-hk` → auth-aware entry under that locale.
    if (restPath === '/') {
      const dest = entryDestination(request)
      const redirectUrl = request.nextUrl.clone()
      redirectUrl.pathname = `/${maybeLocale}${dest}`
      return NextResponse.redirect(redirectUrl)
    }

    const stored = prerenderedRoute(restPath, maybeLocale)
    // This language's own copy, at this very address.
    if (stored === pathname)
      return applyLocale(NextResponse.next(), maybeLocale)

    if (stored) return applyLocale(rewriteTo(request, stored), maybeLocale)

    const rewriteUrl = request.nextUrl.clone()
    rewriteUrl.pathname = restPath

    const response = NextResponse.rewrite(rewriteUrl)
    return applyLocale(response, maybeLocale)
  }

  // Bare `/` → auth-aware English entry (preserve query string).
  if (pathname === '/') {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = entryDestination(request)
    return NextResponse.redirect(redirectUrl)
  }

  // The English copy of a prerendered page. The address stays unprefixed.
  const stored = prerenderedRoute(pathname, DEFAULT_LOCALE)
  if (stored) return applyLocale(rewriteTo(request, stored), DEFAULT_LOCALE)

  // Unprefixed English path — set locale and continue (no redirect to `/en`).
  const response = NextResponse.next()
  return applyLocale(response, DEFAULT_LOCALE)
}

export const config = {
  matcher: [
    /*
     * Match all pathnames except static assets handled in shouldSkip.
     * Still run for `/` and all app routes.
     */
    '/((?!_next/static|_next/image).*)',
  ],
}
