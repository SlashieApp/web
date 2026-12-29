import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LOCALE_COOKIE, LOCALE_HEADER } from '@/i18n/locales'
import { PRERENDERED_PATHS } from '@/i18n/prerenderedPaths'
import { proxy } from '@/proxy'
import { AUTH_COOKIE_NAME } from '@/utils/authCookie'

function request(
  path: string,
  opts?: { cookie?: string; host?: string },
): NextRequest {
  const host = opts?.host ?? 'slashie.app'
  const url = new URL(path, `https://${host}`)
  const headers = new Headers()
  headers.set('host', host)
  if (opts?.cookie) headers.set('cookie', opts.cookie)
  return new NextRequest(url, { headers })
}

describe('proxy locale routing', async () => {
  it('redirects guest / to /home and preserves query', async () => {
    const res = await proxy(request('/?utm=1'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('https://slashie.app/home?utm=1')
  })

  it('redirects signed-in / to /search', async () => {
    const res = await proxy(
      request('/', { cookie: `${AUTH_COOKIE_NAME}=token` }),
    )
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('https://slashie.app/search')
  })

  it('redirects /zh-hk guest to /zh-hk/home and signed-in to /zh-hk/search', async () => {
    const guest = await proxy(request('/zh-hk'))
    expect(guest.headers.get('location')).toBe('https://slashie.app/zh-hk/home')

    const authed = await proxy(
      request('/zh-hk', { cookie: `${AUTH_COOKIE_NAME}=token` }),
    )
    expect(authed.headers.get('location')).toBe(
      'https://slashie.app/zh-hk/search',
    )
  })

  it('308-redirects /en/... to unprefixed paths', async () => {
    const res = await proxy(request('/en/pricing?x=1'))
    expect(res.status).toBe(308)
    expect(res.headers.get('location')).toBe('https://slashie.app/pricing?x=1')

    const root = await proxy(request('/en'))
    expect(root.status).toBe(308)
    expect(root.headers.get('location')).toBe('https://slashie.app/')
  })

  it('serves bare English paths with en locale (no redirect)', async () => {
    const res = await proxy(request('/search'))
    expect(res.status).toBe(200)
    expect(res.headers.get(LOCALE_HEADER)).toBe('en')
    expect(res.headers.get('set-cookie') ?? '').toContain(`${LOCALE_COOKIE}=en`)
  })

  it('rewrites /zh-hk/... and sets zh-hk locale', async () => {
    const res = await proxy(request('/zh-hk/search?mode=tasks'))
    expect(res.status).toBe(200)
    expect(res.headers.get(LOCALE_HEADER)).toBe('zh-hk')
    expect(res.headers.get('x-middleware-rewrite')).toBe(
      'https://slashie.app/search?mode=tasks',
    )
  })

  // Each language has its own copy in the cache (web#888), so an English page
  // can never answer a Chinese address.
  it.each(PRERENDERED_PATHS)(
    'serves %s from its English copy, and /zh-hk from its own',
    async (path) => {
      const en = await proxy(request(`${path}?utm=1`))
      expect(en.status).toBe(200)
      expect(en.headers.get('x-middleware-rewrite')).toBe(
        `https://slashie.app/en${path}?utm=1`,
      )
      expect(en.headers.get(LOCALE_HEADER)).toBe('en')
      expect(en.headers.get('set-cookie')).toContain(`${LOCALE_COOKIE}=en`)

      const zh = await proxy(request(`/zh-hk${path}`))
      expect(zh.status).toBe(200)
      expect(zh.headers.get('x-middleware-rewrite')).toBeNull()
      expect(zh.headers.get('x-middleware-next')).toBe('1')
      expect(zh.headers.get(LOCALE_HEADER)).toBe('zh-hk')
      expect(zh.headers.get('set-cookie')).toContain(`${LOCALE_COOKIE}=zh-hk`)
    },
  )

  it('serves the same copies at an address that ends in a slash', async () => {
    const en = await proxy(request('/home/'))
    expect(en.headers.get('x-middleware-rewrite')).toBe(
      'https://slashie.app/en/home',
    )
    const zh = await proxy(request('/zh-hk/home/'))
    expect(zh.headers.get('x-middleware-rewrite')).toBe(
      'https://slashie.app/zh-hk/home',
    )
    expect(zh.headers.get(LOCALE_HEADER)).toBe('zh-hk')
  })

  // A Cloudflare redirect rule sends slashie.app to www (FE-616). A redirect
  // here as well once made a loop.
  it('serves www and the apex without a host redirect', async () => {
    for (const host of ['www.slashie.app', 'slashie.app']) {
      const res = await proxy(request('/search?mode=tasks', { host }))
      expect(res.status).toBe(200)
      expect(res.headers.get('location')).toBeNull()
    }
  })

  it('does not force localhost onto the public origin', async () => {
    const res = await proxy(request('/search', { host: 'localhost' }))
    expect(res.status).toBe(200)
    expect(res.headers.get('location')).toBeNull()
  })

  it('skips /api auth mobile-redirect (no locale cookie rewrite)', async () => {
    const res = await proxy(
      request('/api/auth/mobile-redirect?code=test&state=abc'),
    )
    expect(res.status).toBe(200)
    expect(res.headers.get(LOCALE_HEADER)).toBeNull()
    expect(res.headers.get('set-cookie')).toBeNull()
  })

  it('301s /workers/[workerId] after workerProfileRedirect', async () => {
    vi.stubEnv('NEXT_PUBLIC_GRAPHQL_URL', 'https://apollo.example')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { workerProfileRedirect: { userId: 'user-9' } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    const res = await proxy(request('/workers/worker-1?fromTask=task-1'))
    expect(res.status).toBe(301)
    expect(res.headers.get('location')).toBe(
      'https://slashie.app/profile/user-9?fromTask=task-1',
    )
    expect(fetchMock).toHaveBeenCalled()
  })

  it('404s /workers/[workerId] when the document id does not resolve', async () => {
    vi.stubEnv('NEXT_PUBLIC_GRAPHQL_URL', 'https://apollo.example')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: { workerProfileRedirect: null } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const res = await proxy(request('/workers/missing-worker'))
    expect(res.status).toBe(404)
    expect(res.headers.get('location')).toBeNull()
  })

  it('leaves the workers directory in place', async () => {
    const res = await proxy(request('/workers'))
    expect(res.status).toBe(200)
    expect(res.headers.get('location')).toBeNull()
  })
})

afterEach(async () => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})
