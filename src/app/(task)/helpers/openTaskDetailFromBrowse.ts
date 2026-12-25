import { stripLocalePrefix } from '@/i18n/navigation'
import { APP_HOME, MY_TASKS_HREF } from '@/utils/appRoutes'

function barePathname(pathname: string): string {
  return stripLocalePrefix(pathname.split('?')[0] || pathname)
}

/** True for `/search` (locale prefix allowed). */
export function isSearchBrowsePath(pathname: string): boolean {
  return barePathname(pathname) === '/search'
}

/** `/tasks/[slug]` and its owner preview `/tasks/[slug]/preview`. */
const TASK_DETAIL_PATH = /^\/tasks\/([^/]+)(?:\/preview)?$/

/** True for `/tasks/[slug]` or its preview (not edit or other nested routes). */
export function isTaskDetailPath(pathname: string): boolean {
  return TASK_DETAIL_PATH.test(barePathname(pathname))
}

/** Task id on `/tasks/[slug]` or its preview (locale prefix allowed). */
export function taskIdFromDetailPath(pathname: string): string | null {
  const match = barePathname(pathname).match(TASK_DETAIL_PATH)
  return match?.[1] ?? null
}

/**
 * Routes that keep the shared marketplace Mapbox instance mounted in the
 * (task) layout: browse search and the public task-detail page (not edit).
 */
export function isPersistentMarketplaceMapPath(pathname: string): boolean {
  return isSearchBrowsePath(pathname) || isTaskDetailPath(pathname)
}

/** True when task detail was opened from `/search` (`?from=search`). */
export function isTaskDetailFromSearchQuery(search: string): boolean {
  return new URLSearchParams(search).get('from') === 'search'
}

export function taskDetailHrefFromBrowse(
  taskId: string,
  options?: { fromSearch?: boolean; lat?: number; lng?: number },
): string {
  if (!options?.fromSearch) return `/tasks/${taskId}`
  const params = new URLSearchParams({ from: 'search' })
  if (
    options.lat != null &&
    options.lng != null &&
    Number.isFinite(options.lat) &&
    Number.isFinite(options.lng)
  ) {
    params.set('lat', options.lat.toFixed(5))
    params.set('lng', options.lng.toFixed(5))
  }
  return `/tasks/${taskId}?${params}`
}

/** Task detail opened from My Tasks (back returns there, FE-210). */
export function taskDetailHrefFromMyTasks(taskId: string): string {
  return `/tasks/${taskId}?from=tasks`
}

/** Each list as it was left, for task detail's back. */
const LAST_HREF_KEYS = {
  search: 'slashie.last-search-href',
  tasks: 'slashie.last-tasks-href',
} as const

type RememberedList = keyof typeof LAST_HREF_KEYS

/** Remember the list's current view (bare path + query). */
export function rememberListHref(list: RememberedList, href: string): void {
  try {
    sessionStorage.setItem(LAST_HREF_KEYS[list], href)
  } catch {
    // Storage can be blocked; back then lands on the plain list.
  }
}

export function readListHref(list: RememberedList): string | null {
  try {
    return sessionStorage.getItem(LAST_HREF_KEYS[list])
  } catch {
    return null
  }
}

const LAST_PICK_KEY = 'slashie.last-search-pick'
const LIST_OPEN_KEY = 'slashie.search-list-open'

/**
 * Remember the task picked in the search, or none: the card in the middle of
 * the phone's row, the open card on a laptop, or the task just opened.
 */
export function rememberSearchPick(taskId: string | null): void {
  try {
    if (taskId) sessionStorage.setItem(LAST_PICK_KEY, taskId)
    else sessionStorage.removeItem(LAST_PICK_KEY)
  } catch {
    // Storage can be blocked; back then starts at the first card.
  }
}

export function readSearchPick(): string | null {
  try {
    return sessionStorage.getItem(LAST_PICK_KEY)
  } catch {
    return null
  }
}

/**
 * Remember that they left the search from the phone's list, which lies over
 * the map: back opens it again, however often, until they close it.
 */
export function rememberListOpen(open: boolean): void {
  try {
    if (open) sessionStorage.setItem(LIST_OPEN_KEY, '1')
    else sessionStorage.removeItem(LIST_OPEN_KEY)
  } catch {
    // Storage can be blocked; back then shows the map.
  }
}

export function wasListOpen(): boolean {
  try {
    return sessionStorage.getItem(LIST_OPEN_KEY) !== null
  } catch {
    return false
  }
}

/** For logging out: the words in them are not for the next person. */
export function forgetListHrefs(): void {
  try {
    for (const key of [
      ...Object.values(LAST_HREF_KEYS),
      LAST_PICK_KEY,
      LIST_OPEN_KEY,
    ]) {
      sessionStorage.removeItem(key)
    }
  } catch {
    // Nothing was kept.
  }
}

/**
 * Where task detail's back goes (FE-210): only ever My Tasks or search. Each is
 * the view the person left: My Tasks with its search and filters, search with
 * its query, filters and map centre. Every other entry (direct link, message,
 * after create, edit or quote) lands on /search, or on the home page for a
 * visitor (`fallback`, FE-445).
 */
export function taskDetailBackHref(
  locationSearch: string,
  remembered: Partial<Record<RememberedList, string | null>>,
  fallback: string = APP_HOME,
): string {
  const from = new URLSearchParams(locationSearch).get('from')
  const { search, tasks } = remembered
  if (from === 'tasks') {
    return tasks && barePathname(tasks) === MY_TASKS_HREF
      ? tasks
      : MY_TASKS_HREF
  }
  if (from === 'search' && search && isSearchBrowsePath(search)) return search
  return fallback
}
