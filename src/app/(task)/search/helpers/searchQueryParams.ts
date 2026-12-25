import type { BrowseReferenceLocation } from '../../helpers/browseReferenceLocation'
import { URL_SEEDED_AREA_LABEL } from '../../helpers/browseReferenceLocation'
import {
  type BrowseBudgetFilter,
  type BrowseDateFilter,
  browseDatePresetRange,
  localDateKey,
  parseBrowseBudget,
} from '../../helpers/taskBrowseHelpers'

/**
 * URL codec for the task /search surface. Viewport and filters live in the
 * query string so searches are shareable, and Back finds them again:
 *
 *   /search?lat=51.54012&lng=-0.14370&radius=5&q=plumber&category=handyman
 *   /search?date=week&min=50&max=100 · date=2026-12-25..2026-12-28
 */

export type SearchUrlState = {
  lat?: number
  lng?: number
  radiusMiles?: number
  taskSearchText?: string
  taskCategory?: string
  dateFilter?: BrowseDateFilter
  budget?: BrowseBudgetFilter
}

export type SearchPageSearchParams = Record<
  string,
  string | string[] | undefined
>

export function firstSearchParam(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value ?? undefined
}

function parseCoordinate(
  value: string | undefined,
  min: number,
  max: number,
): number | undefined {
  if (!value) return undefined
  const parsed = Number.parseFloat(value)
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return undefined
  return parsed
}

/** A real local day (`YYYY-MM-DD`), or '' for anything else. */
function parseDay(value: string | undefined): string {
  const day = new Date(`${value}T12:00:00`)
  if (Number.isNaN(day.getTime())) return ''
  return localDateKey(day) === value ? value : ''
}

/** `today`, `week`, or `from..to` with either day left out. */
function parseDateFilter(
  value: string | undefined,
): BrowseDateFilter | undefined {
  if (value === 'today' || value === 'week') return browseDatePresetRange(value)
  const [first, last] = value?.split('..') ?? []
  const from = parseDay(first)
  const to = parseDay(last)
  return from || to ? { preset: 'custom', from, to } : undefined
}

function parseBudget(
  minParam: string | undefined,
  maxParam: string | undefined,
): BrowseBudgetFilter | undefined {
  const { min, max, invalid } = parseBrowseBudget(
    minParam ?? '',
    maxParam ?? '',
  )
  return invalid || (min == null && max == null) ? undefined : { min, max }
}

export function parseSearchUrlState(
  params: SearchPageSearchParams,
): SearchUrlState {
  const lat = parseCoordinate(firstSearchParam(params.lat), -90, 90)
  const lng = parseCoordinate(firstSearchParam(params.lng), -180, 180)
  const radiusRaw = Number.parseFloat(firstSearchParam(params.radius) ?? '')

  return {
    lat: lat != null && lng != null ? lat : undefined,
    lng: lat != null && lng != null ? lng : undefined,
    radiusMiles:
      Number.isFinite(radiusRaw) && radiusRaw > 0 ? radiusRaw : undefined,
    taskSearchText: firstSearchParam(params.q)?.trim() || undefined,
    taskCategory: firstSearchParam(params.category)?.trim() || undefined,
    dateFilter: parseDateFilter(firstSearchParam(params.date)),
    budget: parseBudget(
      firstSearchParam(params.min),
      firstSearchParam(params.max),
    ),
  }
}

/** Reference location seeded from a shared URL (label resolves via reverse geocode). */
export function referenceFromSearchUrlState(
  state: SearchUrlState,
): BrowseReferenceLocation | null {
  if (state.lat == null || state.lng == null) return null
  return {
    lat: state.lat,
    lng: state.lng,
    label: URL_SEEDED_AREA_LABEL,
    source: 'manual',
  }
}

/** Builds the shareable /search URL, omitting defaults to keep links short. */
export function buildSearchUrl(state: SearchUrlState): string {
  const params = new URLSearchParams()
  if (state.lat != null && state.lng != null) {
    params.set('lat', state.lat.toFixed(5))
    params.set('lng', state.lng.toFixed(5))
  }
  if (state.radiusMiles != null) {
    params.set('radius', String(Math.round(state.radiusMiles)))
  }
  if (state.taskSearchText) params.set('q', state.taskSearchText)
  if (state.taskCategory) params.set('category', state.taskCategory)
  if (state.dateFilter) {
    const { preset, from, to } = state.dateFilter
    params.set('date', preset === 'custom' ? `${from}..${to}` : preset)
  }
  if (state.budget?.min != null) params.set('min', String(state.budget.min))
  if (state.budget?.max != null) params.set('max', String(state.budget.max))
  const query = params.toString()
  return query ? `/search?${query}` : '/search'
}
