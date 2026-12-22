import type { WorkersSearchQuery } from '@codegen/schema'

import { isUploadedPortfolioPhoto } from '@/app/(stepflow)/worker/setup/helpers/workerSetupPortfolio'
import {
  type BrowseReferenceLocation,
  CURRENT_LOCATION_LABEL,
  DEFAULT_BROWSE_REFERENCE,
  URL_SEEDED_AREA_LABEL,
} from '@/app/(task)/helpers/browseReferenceLocation'
import { DEFAULT_BROWSE_SUBMITTED_RADIUS_MILES } from '@/app/(task)/helpers/taskBrowseHelpers'
import { browseNearPlaceLabel } from '@/app/(task)/search/helpers/searchResultsListTitle'
import { publicRatingAverage } from '@/content/reviews/reviewModel'
import { formatMessage } from '@/i18n/loadPageI11n'
import {
  distanceMilesBetween,
  parseGeoCoord,
  workerMilesAwayLabel,
} from '@/utils/geoDistance'

export type WorkerSearchItem = WorkersSearchQuery['workers'][number]

/** Their name, else `fallback` ("Worker" / 工作者, FE-577). */
export function workerDisplayName(
  worker: WorkerSearchItem,
  fallback: string,
): string {
  return worker.user?.profile?.name?.trim() || fallback
}

export function workerAvatarUrl(worker: WorkerSearchItem): string | null {
  return (
    worker.user?.profile?.avatarUrl?.trim() ||
    worker.profile?.avatarUrl?.trim() ||
    null
  )
}

/** Approximate service-area label (BE-34 `serviceAreaLabel`) — never an address. */
export function workerServiceAreaLabel(
  worker: WorkerSearchItem,
  /** "{area} (~{miles} miles)" in the reader's language (FE-577). */
  areaWithRadius: string,
): string | null {
  const label = worker.serviceAreaLabel?.trim()
  if (label) return label
  const area = worker.preferredLocation?.name?.trim()
  if (!area) return null
  const radius = worker.serviceArea?.radiusMiles
  return radius != null && radius > 0
    ? formatMessage(areaWithRadius, { area, miles: Math.round(radius) })
    : area
}

/** Their headline, else their area, else `fallback` ("Local worker on Slashie", FE-577). */
export function workerSubtitle(
  worker: WorkerSearchItem,
  fallback: string,
): string {
  const tagline = worker.tagline?.trim()
  if (tagline) return tagline
  const area = worker.preferredLocation?.name?.trim()
  return area || fallback
}

export function workerRatingLabel(worker: WorkerSearchItem): string | null {
  const summary = worker.ratingSummary
  const average = publicRatingAverage(summary)
  if (!summary || average == null) return null
  return `${average.toFixed(1)} (${summary.count})`
}

/**
 * How far they are from the area searched: "1.2 miles away" (FE-703). Null
 * while nobody has chosen an area, as the page then starts from a place the
 * reader never picked, and for a worker with no place saved.
 */
export function workerDistanceLabel(
  worker: WorkerSearchItem,
  reference: BrowseReferenceLocation,
  copy: Parameters<typeof workerMilesAwayLabel>[1],
): string | null {
  if (reference.source === 'default') return null
  const lat = parseGeoCoord(worker.preferredLocation?.lat)
  const lng = parseGeoCoord(worker.preferredLocation?.lng)
  if (lat == null || lng == null) return null
  return workerMilesAwayLabel(
    distanceMilesBetween(reference.lat, reference.lng, lat, lng),
    copy,
  )
}

/**
 * The photo of their work a tall card leads with: the first one they uploaded.
 * A worker sees their own old links to other hosts here too; those are not
 * photos Slashie can show.
 */
export function workerWorkPhoto(worker: WorkerSearchItem): string | null {
  return worker.portfolioUrls?.find(isUploadedPortfolioPhoto)?.trim() ?? null
}

/** "8 yrs exp" / 8 年經驗 (FE-577); none without years. */
export function workerExperienceShortLabel(
  worker: WorkerSearchItem,
  copy: { experienceOne: string; experienceMany: string },
): string | null {
  const years = worker.yearsExperience
  if (years == null || years <= 0) return null
  return formatMessage(years === 1 ? copy.experienceOne : copy.experienceMany, {
    count: years,
  })
}

/** "3 workers near Camden" / 「Camden附近有 3 位工作者」, the app's words (FE-577). */
export function formatWorkersListTitle(
  count: number,
  areaLabel: string,
  copy: {
    resultsTitle: string
    resultsTitleOne: string
    nearYou: string
    nearThisArea: string
    defaultPlace: string
  },
): string {
  return formatMessage(count === 1 ? copy.resultsTitleOne : copy.resultsTitle, {
    count,
    area: browseNearPlaceLabel(areaLabel, {
      nearYou: copy.nearYou,
      thisArea: copy.nearThisArea,
      defaultPlace: copy.defaultPlace,
    }),
  })
}

/** The area the empty card says nobody covers: "your area", "London". */
export function workersCoverAreaLabel(
  areaLabel: string,
  copy: { coverYourArea: string; nearThisArea: string; defaultPlace: string },
): string {
  return browseNearPlaceLabel(areaLabel, {
    nearYou: copy.coverYourArea,
    thisArea: copy.nearThisArea,
    defaultPlace: copy.defaultPlace,
  })
}

/**
 * What the Area field shows for the places Slashie names itself, in the
 * reader's language (FE-675). Anything else is a map result or their own words.
 */
export function workersAreaFieldText(
  areaLabel: string,
  copy: { currentLocation: string; sharedArea: string; defaultPlace: string },
): string {
  if (areaLabel === CURRENT_LOCATION_LABEL) return copy.currentLocation
  if (areaLabel === URL_SEEDED_AREA_LABEL) return copy.sharedArea
  if (areaLabel === DEFAULT_BROWSE_REFERENCE.label) return copy.defaultPlace
  return areaLabel
}

/** The distance filter, in miles like the worker cards (FE-675): "12 miles". */
export function workersDistanceLabel(
  miles: number,
  copy: { distanceValue: string; distanceValueOne: string },
): string {
  const whole = Math.round(miles)
  return whole === 1
    ? copy.distanceValueOne
    : formatMessage(copy.distanceValue, { miles: whole })
}

export type WorkersListState =
  | 'loading'
  | 'error'
  | 'results'
  /** Something they chose narrows the search to nobody: it can be cleared. */
  | 'noMatch'
  /** Nobody covers the area yet, whatever they choose. */
  | 'empty'

/** What the list under the search bar shows (FE-697). */
export function workersListState(input: {
  loading: boolean
  hasError: boolean
  count: number
  searchText: string
  verifiedOnly: boolean
  radiusMiles: number
}): WorkersListState {
  if (input.count > 0) return 'results'
  if (input.loading) return 'loading'
  if (input.hasError) return 'error'
  // A wider distance than the page starts with never hides anyone.
  const narrowed =
    input.searchText.trim() !== '' ||
    input.verifiedOnly ||
    input.radiusMiles < DEFAULT_BROWSE_SUBMITTED_RADIUS_MILES
  return narrowed ? 'noMatch' : 'empty'
}

export type WorkerFilterTag =
  | { kind: 'search'; label: string }
  | { kind: 'verified'; label: string }
  | { kind: 'radius'; label: string }

/** Submitted worker filters that differ from defaults (shown as result-title chips). */
export function buildWorkerActiveFilterTags(input: {
  submittedWorkerSearchText: string
  submittedVerifiedOnly: boolean
  submittedRadiusMiles: number
  verifiedLabel: string
  distanceLabel: string
}): WorkerFilterTag[] {
  const tags: WorkerFilterTag[] = []
  const search = input.submittedWorkerSearchText.trim()
  if (search) tags.push({ kind: 'search', label: search })
  if (input.submittedVerifiedOnly) {
    tags.push({ kind: 'verified', label: input.verifiedLabel })
  }
  if (input.submittedRadiusMiles !== DEFAULT_BROWSE_SUBMITTED_RADIUS_MILES) {
    tags.push({ kind: 'radius', label: input.distanceLabel })
  }
  return tags
}
