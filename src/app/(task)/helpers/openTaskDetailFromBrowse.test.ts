import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  forgetListHrefs,
  isPersistentMarketplaceMapPath,
  isSearchBrowsePath,
  isTaskDetailFromSearchQuery,
  isTaskDetailPath,
  readListHref,
  readSearchPick,
  rememberListHref,
  rememberListOpen,
  rememberSearchPick,
  taskDetailBackHref,
  taskDetailHrefFromBrowse,
  taskDetailHrefFromMyTasks,
  taskIdFromDetailPath,
  wasListOpen,
} from './openTaskDetailFromBrowse'

describe('isSearchBrowsePath', () => {
  it('matches /search with or without a locale prefix', () => {
    expect(isSearchBrowsePath('/search')).toBe(true)
    expect(isSearchBrowsePath('/zh-hk/search')).toBe(true)
    expect(isSearchBrowsePath('/search?lat=51.5')).toBe(true)
    expect(isSearchBrowsePath('/zh-hk/search?q=plumber')).toBe(true)
  })

  it('rejects home, task detail, and other browse paths', () => {
    expect(isSearchBrowsePath('/')).toBe(false)
    expect(isSearchBrowsePath('/tasks')).toBe(false)
    expect(isSearchBrowsePath('/tasks/task-1')).toBe(false)
    expect(isSearchBrowsePath('/zh-hk/tasks/task-1')).toBe(false)
    expect(isSearchBrowsePath('/searching')).toBe(false)
  })
})

describe('isTaskDetailPath', () => {
  it('matches public task detail with or without a locale prefix', () => {
    expect(isTaskDetailPath('/tasks/task-1')).toBe(true)
    expect(isTaskDetailPath('/zh-hk/tasks/task-1')).toBe(true)
  })

  it('treats the owner preview as task detail', () => {
    expect(isTaskDetailPath('/tasks/task-1/preview')).toBe(true)
    expect(isTaskDetailPath('/zh-hk/tasks/task-1/preview')).toBe(true)
  })

  it('rejects search, edit, and other task routes', () => {
    expect(isTaskDetailPath('/search')).toBe(false)
    expect(isTaskDetailPath('/tasks')).toBe(false)
    expect(isTaskDetailPath('/tasks/task-1/edit')).toBe(false)
  })
})

describe('taskIdFromDetailPath', () => {
  it('reads the public task slug with or without a locale prefix', () => {
    expect(taskIdFromDetailPath('/tasks/task-1')).toBe('task-1')
    expect(taskIdFromDetailPath('/zh-hk/tasks/task-1')).toBe('task-1')
    expect(taskIdFromDetailPath('/tasks/task-1/preview')).toBe('task-1')
    expect(taskIdFromDetailPath('/tasks/task-1/edit')).toBeNull()
    expect(taskIdFromDetailPath('/search')).toBeNull()
  })
})

describe('isPersistentMarketplaceMapPath', () => {
  it('keeps the shared map on search and public task detail', () => {
    expect(isPersistentMarketplaceMapPath('/search')).toBe(true)
    expect(isPersistentMarketplaceMapPath('/zh-hk/search')).toBe(true)
    expect(isPersistentMarketplaceMapPath('/tasks/task-1')).toBe(true)
    expect(isPersistentMarketplaceMapPath('/zh-hk/tasks/task-1')).toBe(true)
  })

  it('unmounts the map on edit and other task routes', () => {
    expect(isPersistentMarketplaceMapPath('/tasks')).toBe(false)
    expect(isPersistentMarketplaceMapPath('/tasks/task-1/edit')).toBe(false)
    expect(isPersistentMarketplaceMapPath('/')).toBe(false)
  })
})

describe('isTaskDetailFromSearchQuery', () => {
  it('reads the from=search handoff flag', () => {
    expect(isTaskDetailFromSearchQuery('?from=search')).toBe(true)
    expect(isTaskDetailFromSearchQuery('from=search&lat=51.5')).toBe(true)
    expect(isTaskDetailFromSearchQuery('?from=requests')).toBe(false)
    expect(isTaskDetailFromSearchQuery('')).toBe(false)
  })
})

describe('taskDetailHrefFromBrowse', () => {
  it('builds a shareable task path and tags search as the source', () => {
    expect(taskDetailHrefFromBrowse('task-1')).toBe('/tasks/task-1')
    expect(taskDetailHrefFromBrowse('task-1', { fromSearch: false })).toBe(
      '/tasks/task-1',
    )
    expect(taskDetailHrefFromBrowse('task-1', { fromSearch: true })).toBe(
      '/tasks/task-1?from=search',
    )
    expect(
      taskDetailHrefFromBrowse('task-1', {
        fromSearch: true,
        lat: 51.5074,
        lng: -0.1278,
      }),
    ).toBe('/tasks/task-1?from=search&lat=51.50740&lng=-0.12780')
  })
})

describe('taskDetailBackHref (FE-210)', () => {
  it('returns to My Tasks when opened from there', () => {
    expect(
      taskDetailBackHref('?from=tasks', { search: '/search?q=paint' }),
    ).toBe('/tasks')
    expect(taskDetailHrefFromMyTasks('t1')).toBe('/tasks/t1?from=tasks')
  })

  it('returns to My Tasks with the search and filters it was left with', () => {
    const tasks = '/tasks?q=tap&role=hosted'
    expect(taskDetailBackHref('?from=tasks', { tasks })).toBe(tasks)
    expect(taskDetailBackHref('?from=search', { tasks })).toBe('/search')
    // Never anywhere but My Tasks, even if storage holds something else.
    expect(taskDetailBackHref('?from=tasks', { tasks: '/tasks/t9/edit' })).toBe(
      '/tasks',
    )
  })

  it('returns to the search view the user left', () => {
    expect(
      taskDetailBackHref('?from=search&lat=51.5&lng=-0.1', {
        search: '/search?lat=51.50000&lng=-0.10000&q=paint',
      }),
    ).toBe('/search?lat=51.50000&lng=-0.10000&q=paint')
  })

  it('lands on plain search for every other entry', () => {
    expect(taskDetailBackHref('', { search: '/search?q=paint' })).toBe(
      '/search',
    )
    expect(taskDetailBackHref('?from=search', {})).toBe('/search')
    // Never anywhere but search, even if storage holds something else.
    expect(
      taskDetailBackHref('?from=search', { search: '/tasks/t9/edit' }),
    ).toBe('/search')
  })

  it('lands on the fallback a visitor gets when nothing says where they came from', () => {
    expect(taskDetailBackHref('', {}, '/home')).toBe('/home')
    expect(taskDetailBackHref('?from=tasks', {}, '/home')).toBe('/tasks')
    expect(
      taskDetailBackHref(
        '?from=search',
        { search: '/search?q=paint' },
        '/home',
      ),
    ).toBe('/search?q=paint')
  })
})

describe('the lists as they were left', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the search, the card picked in it, and forgets both at log out', () => {
    const kept = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    })
    rememberListHref('search', '/search?q=tap')
    rememberSearchPick('task-3')
    expect(readListHref('search')).toBe('/search?q=tap')
    expect(readSearchPick()).toBe('task-3')

    rememberSearchPick(null)
    expect(readSearchPick()).toBeNull()

    rememberSearchPick('task-3')
    rememberListOpen(true)
    forgetListHrefs()
    expect(kept.size).toBe(0)
  })

  it('knows they left from the phone’s list, whatever is picked since (FE-746)', () => {
    const kept = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    })
    expect(wasListOpen()).toBe(false)
    rememberListOpen(true)
    // The row under the list goes on picking by itself.
    rememberSearchPick('task-3')
    expect(wasListOpen()).toBe(true)
    rememberListOpen(false)
    expect(wasListOpen()).toBe(false)
    expect(readSearchPick()).toBe('task-3')
  })

  it('does without storage where it is blocked', () => {
    vi.stubGlobal('sessionStorage', undefined)
    expect(() => rememberSearchPick('task-3')).not.toThrow()
    expect(() => rememberListOpen(true)).not.toThrow()
    expect(readSearchPick()).toBeNull()
    expect(wasListOpen()).toBe(false)
  })
})
