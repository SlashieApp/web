import { BRAND_MAP_PIN } from '@/theme/brand'
import type { TaskMapTask } from '../types'
import { pinMilesText, pinPriceText, taskPinContentSig } from './content'
import { type TaskMapPinHandle, taskMarkerElement } from './marker'
import { PIN, PIN_FONT, PIN_Z_INDEX } from './styles'

export type { TaskMapPinHandle }

export { pinMilesText, pinPriceText, taskPinContentSig }
export { PIN_Z_INDEX, pinDotVisual, pinStackZIndex } from './styles'
export {
  PIN_MAPBOX_ANCHOR,
  PIN_MAPBOX_OFFSET,
  pinVisualState,
} from './marker'

/** GraphQL / JSON often returns coordinates as strings; Mapbox needs finite numbers. */
export function parseCoord(value: unknown): number | null {
  if (value == null) return null
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const n = Number.parseFloat(value.trim())
    return Number.isFinite(n) ? n : null
  }
  return null
}

export function taskLngLat(
  task: TaskMapTask,
): { lng: number; lat: number } | null {
  const lat = parseCoord(task.locationLat)
  const lng = parseCoord(task.locationLng)
  if (lat == null || lng == null) return null
  return { lat, lng }
}

export function tasksMarkerSig(tasks: TaskMapTask[]): string {
  return tasks
    .map((t) => {
      const ll = taskLngLat(t)
      if (!ll) return ''
      return `${t.id}:${ll.lat},${ll.lng}:${taskPinContentSig(t)}`
    })
    .filter(Boolean)
    .join('|')
}

/** The pill of a `referenceMarkerElement`, found again when its words change. */
const REFERENCE_PILL_ATTR = 'data-reference-label'

/** Writes the words on the search centre's pill; none hides the pill. */
export function setReferenceMarkerLabel(
  root: HTMLElement,
  label: string | undefined,
) {
  const pill = root.querySelector<HTMLElement>(`[${REFERENCE_PILL_ATTR}]`)
  if (!pill) return
  const text = label?.trim() ?? ''
  if (pill.textContent !== text) pill.textContent = text
  pill.style.display = text ? 'block' : 'none'
}

/**
 * The search centre's marker: a brand dot with a pill hanging below it. The
 * pill says "You" when the visitor shared their location, else the area's name
 * (`searchPinLabel`, FE-675). Task price pills and cluster counts sit above or
 * on their dots, so below is the side where it does not cover a task at the
 * same spot (FE-622). The pill is absolutely positioned so the root's layout
 * box stays the 18px dot — the Mapbox `center` anchor keeps the dot exactly
 * on the coordinate.
 */
export function referenceMarkerElement(label?: string): HTMLDivElement {
  const root = document.createElement('div')
  root.setAttribute('aria-hidden', 'true')
  Object.assign(root.style, {
    position: 'relative',
    width: '18px',
    height: '18px',
    zIndex: PIN_Z_INDEX.me,
    pointerEvents: 'none',
  })

  const dot = document.createElement('div')
  Object.assign(dot.style, {
    position: 'absolute',
    inset: '0',
    borderRadius: '50%',
    background: BRAND_MAP_PIN,
    border: '3px solid #ffffff',
    boxShadow: '0 0 0 2px rgba(0,220,130,0.35), 0 2px 8px rgba(10,21,18,0.25)',
  })

  // Same pill chrome as the task price pill, inverted: green fill, ink label
  // (500, as the app). White on green 400 is 1.8:1, so it is never used.
  const pill = document.createElement('div')
  pill.setAttribute(REFERENCE_PILL_ATTR, '')
  pill.textContent = label?.trim() ?? ''
  Object.assign(pill.style, {
    display: pill.textContent ? 'block' : 'none',
    position: 'absolute',
    top: 'calc(100% + 6px)',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '4px 10px',
    borderRadius: '999px',
    background: PIN.green,
    color: PIN.ink,
    fontFamily: PIN_FONT,
    fontSize: '12px',
    fontWeight: '500',
    lineHeight: '1.2',
    whiteSpace: 'nowrap',
    // A place can have a long name; "You" never reaches this.
    maxWidth: '160px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    boxShadow: PIN.shadow,
  })

  root.append(dot, pill)
  return root
}

export { taskMarkerElement }
