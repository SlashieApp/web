import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const capture = vi.fn()

vi.mock('./capture', () => ({
  capture: (...args: unknown[]) => capture(...args),
}))

import { COOKIE_CONSENT_STORAGE_KEY, type CookieConsentStatus } from './consent'
import { captureWorkerProfileView } from './worker-profile-view'

describe('captureWorkerProfileView', () => {
  const marks = new Map<string, string>()

  function choose(consent: CookieConsentStatus) {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) =>
          key === COOKIE_CONSENT_STORAGE_KEY && consent !== 'unset'
            ? consent
            : null,
      },
    })
  }

  const view = () =>
    captureWorkerProfileView({
      workerId: 'worker-1',
      workerUserId: 'user-1',
      isAuthenticated: false,
      source: 'direct',
    })

  beforeEach(() => {
    capture.mockReset()
    marks.clear()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => marks.get(key) ?? null,
      setItem: (key: string, value: string) => marks.set(key, value),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(['rejected', 'unset'] as const)(
    'counts and marks nothing while consent is %s',
    (consent) => {
      choose(consent)
      view()
      expect(capture).not.toHaveBeenCalled()
      expect(marks.size).toBe(0)
    },
  )

  it('counts once per tab with consent, also when it was given later', () => {
    choose('unset')
    view()
    choose('accepted')
    view()
    view()
    expect(capture).toHaveBeenCalledTimes(1)
    expect([...marks.keys()]).toEqual(['ph_worker_view_worker-1'])
  })
})
