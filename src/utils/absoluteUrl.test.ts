import { afterEach, describe, expect, it, vi } from 'vitest'

import { absoluteUrlFromEnv } from './absoluteUrl'

describe('absoluteUrlFromEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns a full URL as it is', () => {
    expect(absoluteUrlFromEnv('https://cdn.example.com/a.png')).toBe(
      'https://cdn.example.com/a.png',
    )
  })

  it('puts a path on the app URL, without a doubled slash', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://slashie.app/')
    expect(absoluteUrlFromEnv('/tasks/1')).toBe('https://slashie.app/tasks/1')
    expect(absoluteUrlFromEnv('tasks/1')).toBe('https://slashie.app/tasks/1')
  })

  it('returns the path itself without an app URL', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '')
    expect(absoluteUrlFromEnv('/tasks/1')).toBe('/tasks/1')
  })
})
