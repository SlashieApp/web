import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const capture = vi.fn()

vi.mock('./capture', () => ({
  capture: (...args: unknown[]) => capture(...args),
}))

import { COOKIE_CONSENT_STORAGE_KEY, type CookieConsentStatus } from './consent'
import {
  captureTaskDetailOpenedFromSearch,
  captureTaskDetailView,
  resolveTaskDetailViewerRole,
} from './task-detail-view'

describe('captureTaskDetailOpenedFromSearch', () => {
  beforeEach(() => {
    capture.mockReset()
  })

  it('records a visitor opening task detail from search', () => {
    captureTaskDetailOpenedFromSearch({
      taskId: 'task-1',
      isAuthenticated: false,
      surface: 'list',
    })

    expect(capture).toHaveBeenCalledWith('task_detail_opened_from_search', {
      task_id: 'task-1',
      viewer: 'visitor',
      is_authenticated: false,
      surface: 'list',
    })
  })

  it('records a signed-in viewer opening from the map', () => {
    captureTaskDetailOpenedFromSearch({
      taskId: 'task-2',
      isAuthenticated: true,
      surface: 'map',
    })

    expect(capture).toHaveBeenCalledWith('task_detail_opened_from_search', {
      task_id: 'task-2',
      viewer: 'signed_in',
      is_authenticated: true,
      surface: 'map',
    })
  })
})

describe('captureTaskDetailView', () => {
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
    captureTaskDetailView({
      taskId: 'task-1',
      taskSlug: 'fix-a-tap',
      viewerRole: 'visitor',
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
    expect([...marks.keys()]).toEqual(['ph_task_view_task-1'])
  })
})

describe('resolveTaskDetailViewerRole', () => {
  it('prefers owner, then worker, then visitor', () => {
    expect(
      resolveTaskDetailViewerRole({
        isOwner: true,
        isAuthenticated: true,
        hasWorkerProfile: true,
      }),
    ).toBe('owner')
    expect(
      resolveTaskDetailViewerRole({
        isOwner: false,
        isAuthenticated: true,
        hasWorkerProfile: true,
      }),
    ).toBe('worker')
    expect(
      resolveTaskDetailViewerRole({
        isOwner: false,
        isAuthenticated: false,
        hasWorkerProfile: false,
      }),
    ).toBe('visitor')
  })
})
