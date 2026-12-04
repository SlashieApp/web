/**
 * How far the task map zooms, and when a zoom out lets go of the selected
 * task (FE-648). The app keeps the same numbers in `src/constants/map.ts`.
 */

/** The widest view: about a region. */
export const MAP_MIN_ZOOM = 10

/**
 * The closest view on `/search`. A browse pin sits at the task's public
 * point, up to about 236 m from the real address (FE-472), so a closer view
 * would imply a precision the pin does not have. At 15 a phone shows roughly
 * 600 m across: the streets around the task, not a building.
 */
export const BROWSE_MAP_MAX_ZOOM = 15

/**
 * The closest view on task detail. The poster and the booked worker see the
 * exact address there, and the approximate circle is framed to its window.
 */
export const DETAIL_MAP_MAX_ZOOM = 17

/** The closest zoom for the camera the map is on. */
export function mapMaxZoomFor(cameraMode: 'browse' | 'detail'): number {
  return cameraMode === 'detail' ? DETAIL_MAP_MAX_ZOOM : BROWSE_MAP_MAX_ZOOM
}

/**
 * How far below the selection's own view a person has to zoom out before the
 * task is deselected: one level, which is one press of the minus button.
 */
export const SELECTION_ZOOM_OUT_LEVELS = 1

/**
 * True once a person has zoomed out a full level from the view the selection
 * opened. Zooming in, panning and a small zoom out keep the selection.
 * `selectionZoom` is null while nothing is selected.
 */
export function zoomedOutPastSelection(
  zoom: number,
  selectionZoom: number | null,
): boolean {
  if (selectionZoom == null || !Number.isFinite(zoom)) return false
  // A step of exactly one level can land a hair short of it.
  return zoom <= selectionZoom - SELECTION_ZOOM_OUT_LEVELS + 0.01
}
