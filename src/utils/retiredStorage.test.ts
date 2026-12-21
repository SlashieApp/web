import { afterEach, describe, expect, it, vi } from 'vitest'

import { COOKIE_CONSENT_STORAGE_KEY } from '@/utils/analytics/consent'

import { RETIRED_STORAGE_KEYS, clearRetiredStorage } from './retiredStorage'

function stubStorage(initial: Record<string, string>) {
  const store = new Map(Object.entries(initial))
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      removeItem: (key: string) => {
        store.delete(key)
      },
    },
  })
  return store
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('clearRetiredStorage (FE-669)', () => {
  it('removes the old last sign-in value and leaves the storage the Cookie Policy lists', () => {
    const store = stubStorage({
      'slashie.last-sign-in': 'email',
      [COOKIE_CONSENT_STORAGE_KEY]: 'rejected',
    })

    clearRetiredStorage()

    expect(store.has('slashie.last-sign-in')).toBe(false)
    expect(store.get(COOKIE_CONSENT_STORAGE_KEY)).toBe('rejected')
  })

  it('does nothing when there is nothing to clear', () => {
    const store = stubStorage({ [COOKIE_CONSENT_STORAGE_KEY]: 'accepted' })

    clearRetiredStorage()

    expect([...store.keys()]).toEqual([COOKIE_CONSENT_STORAGE_KEY])
  })

  it('does not throw when storage is blocked, or on the server', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('blocked')
      },
    })
    expect(() => clearRetiredStorage()).not.toThrow()

    vi.stubGlobal('window', undefined)
    expect(() => clearRetiredStorage()).not.toThrow()
  })

  it('never clears storage that is still in use', () => {
    expect(RETIRED_STORAGE_KEYS).toEqual(['slashie.last-sign-in'])
    expect(RETIRED_STORAGE_KEYS).not.toContain(COOKIE_CONSENT_STORAGE_KEY)
  })
})
