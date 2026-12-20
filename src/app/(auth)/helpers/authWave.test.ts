import { describe, expect, it } from 'vitest'

import { authEntryFor, enterFor, wavePath } from './authWave'

describe('authEntryFor', () => {
  it('finds Log in and Sign up, with or without a locale prefix', () => {
    expect(authEntryFor('/login')).toBe('login')
    expect(authEntryFor('/register')).toBe('register')
    expect(authEntryFor('/zh-hk/login')).toBe('login')
    expect(authEntryFor('/register/')).toBe('register')
  })

  it('leaves every other auth page on the plain shell', () => {
    expect(authEntryFor('/forgot-password')).toBeNull()
    expect(authEntryFor('/verify-email/sent')).toBeNull()
    expect(authEntryFor('/login/extra')).toBeNull()
    expect(authEntryFor(null)).toBeNull()
  })
})

describe('enterFor', () => {
  it('moves forward to Sign up and back to Log in', () => {
    expect(enterFor('register')).toBe('forward')
    expect(enterFor('login')).toBe('back')
  })
})

describe('wavePath', () => {
  const options = {
    width: 1200,
    height: 100,
    periods: 2,
    amplitude: 20,
    baseline: 50,
  }

  it('starts and ends on the same height, so a doubled band loops cleanly', () => {
    const path = wavePath(options)
    const coords = [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ])
    const first = coords[0]
    const lastEdge = coords[coords.length - 3]
    expect(first).toEqual([0, 50])
    expect(lastEdge).toEqual([1200, 50])
  })

  it('stays within the amplitude and closes down to the bottom', () => {
    const path = wavePath({ ...options, phase: 1 })
    expect(path.startsWith('M')).toBe(true)
    expect(path.endsWith('L1200 100L0 100Z')).toBe(true)
    const ys = [...path.matchAll(/[ML]-?[\d.]+ (-?[\d.]+)/g)]
      .map((m) => Number(m[1]))
      .slice(0, -2)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(30)
    expect(Math.max(...ys)).toBeLessThanOrEqual(70)
  })
})
