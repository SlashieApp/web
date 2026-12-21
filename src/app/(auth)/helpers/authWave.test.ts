import { describe, expect, it } from 'vitest'

import { authEntryFor, enterFor } from './authWave'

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
