import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import {
  BROWSE_MAP_MAX_ZOOM,
  DETAIL_MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  SELECTION_ZOOM_OUT_LEVELS,
  mapMaxZoomFor,
  zoomedOutPastSelection,
} from './zoomRules'

const dir = dirname(fileURLToPath(import.meta.url))
const controller = readFileSync(join(dir, 'controller.ts'), 'utf8')

describe('task map zoom rules (FE-648)', () => {
  it('stops /search before building level and lets task detail go closer', () => {
    expect(MAP_MIN_ZOOM).toBe(10)
    expect(BROWSE_MAP_MAX_ZOOM).toBe(15)
    expect(DETAIL_MAP_MAX_ZOOM).toBe(17)
    expect(mapMaxZoomFor('browse')).toBe(BROWSE_MAP_MAX_ZOOM)
    expect(mapMaxZoomFor('detail')).toBe(DETAIL_MAP_MAX_ZOOM)
  })

  it('keeps the selection fly and the detail fly inside the limits', () => {
    // The browse fly asks for 13.5 at least, the detail fly for 14.5.
    expect(13.5).toBeLessThanOrEqual(BROWSE_MAP_MAX_ZOOM)
    expect(14.5).toBeLessThanOrEqual(DETAIL_MAP_MAX_ZOOM)
  })

  it('lets go of the selection after a full level of zoom out', () => {
    expect(SELECTION_ZOOM_OUT_LEVELS).toBe(1)
    expect(zoomedOutPastSelection(12.5, 13.5)).toBe(true)
    expect(zoomedOutPastSelection(11, 13.5)).toBe(true)
    // One press of the minus button can land a hair short of the level.
    expect(zoomedOutPastSelection(12.505, 13.5)).toBe(true)
  })

  it('keeps the selection on a small zoom out, a zoom in, or no selection', () => {
    expect(zoomedOutPastSelection(13, 13.5)).toBe(false)
    expect(zoomedOutPastSelection(13.5, 13.5)).toBe(false)
    expect(zoomedOutPastSelection(15, 13.5)).toBe(false)
    expect(zoomedOutPastSelection(8, null)).toBe(false)
    expect(zoomedOutPastSelection(Number.NaN, 13.5)).toBe(false)
  })
})

describe('task map controller follows the zoom rules', () => {
  it('has no zoom numbers of its own', () => {
    expect(controller).not.toMatch(/const MAP_M(IN|AX)_ZOOM\s*=/)
    expect(controller).toContain("from './zoomRules'")
  })

  it('sets the limit by camera mode, at creation and on every sync', () => {
    expect(controller).toContain(
      "maxZoom: mapMaxZoomFor(initial.cameraMode ?? 'browse')",
    )
    expect(controller).toContain('map.setMaxZoom(max)')
    expect(controller).toMatch(/syncZoomLimit\(\)\s+syncCamera\(\)/)
  })

  it('clusters and the same-spot list use the browse limit', () => {
    expect(controller).toContain(
      'ensureClusterSource(map, BROWSE_MAP_MAX_ZOOM)',
    )
    expect(controller).toContain(
      'shouldOpenTaskStack(zoom, m.getZoom(), BROWSE_MAP_MAX_ZOOM)',
    )
  })

  it('deselects only on a person zooming out on /search', () => {
    const start = controller.indexOf('userZoomRun = (e) => {')
    const end = controller.indexOf("m.on('zoom', userZoomRun)")
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const body = controller.slice(start, end)
    // A person's zoom carries `originalEvent`; the map's own flights do not.
    expect(body).toContain("'originalEvent' in e")
    expect(body).toContain('zoom < lastZoomSeen')
    expect(body).toContain("p.cameraMode === 'detail'")
    expect(body).toContain('p.mapInteractions === false')
    expect(body).toContain('zoomedOutPastSelection(zoom, selectionZoom)')
    expect(body).toContain('p.onSelectTask?.(null)')
    expect(controller).toContain("map.off('zoom', userZoomRun)")
  })

  it('remembers the selection zoom for browse only, and forgets it on deselect', () => {
    expect(controller).toContain('selectionZoom = detail ? null : zoom')
    expect(controller).toMatch(
      /if \(!selectedId \|\| !ll\) \{\s+selectionZoom = null/,
    )
  })
})
