import { formatMessage } from '@/i18n/loadPageI11n'

import {
  CURRENT_LOCATION_LABEL,
  DEFAULT_BROWSE_REFERENCE,
  URL_SEEDED_AREA_LABEL,
} from '../../helpers/browseReferenceLocation'

/** Names for the places Slashie labels itself; any other is a map result. */
export type NearPlaceCopy = {
  nearYou: string
  thisArea: string
  /** London, where the map starts. */
  defaultPlace: string
}

/** Short place label for “near …” list headings, in the reader's language. */
export function browseNearPlaceLabel(
  areaLabel: string,
  copy: NearPlaceCopy,
): string {
  if (areaLabel === CURRENT_LOCATION_LABEL) return copy.nearYou
  if (areaLabel === URL_SEEDED_AREA_LABEL) return copy.thisArea
  if (areaLabel === DEFAULT_BROWSE_REFERENCE.label) return copy.defaultPlace
  return areaLabel
}

/**
 * "24 tasks near London" / 「倫敦附近有 24 個任務」, the app's words (FE-422).
 * `hasMore`: another page exists, so the count reads as `100+`.
 */
export function formatTasksListTitle(
  count: number,
  areaLabel: string,
  copy: NearPlaceCopy & {
    headingOne: string
    headingMany: string
    headingMore: string
  },
  hasMore = false,
): string {
  const text = hasMore
    ? copy.headingMore
    : count === 1
      ? copy.headingOne
      : copy.headingMany
  return formatMessage(text, {
    count,
    place: browseNearPlaceLabel(areaLabel, copy),
  })
}
