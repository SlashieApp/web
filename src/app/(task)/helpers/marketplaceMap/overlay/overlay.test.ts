import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { PIN_Z_INDEX } from '../../taskMap/pin/styles'
import {
  COMPACT_DETAIL_BOTTOM_H,
  COMPACT_DETAIL_HERO_H,
  COMPACT_DETAIL_HERO_PX,
  COMPACT_SEARCH_BOTTOM_H,
  COMPACT_SEARCH_TOP_H,
  DETAIL_MAP_BOTTOM_FADE_SIZE,
  DETAIL_MAP_LEFT_FADE_SIZE,
  MAPBOX_CTRL_CONTAINER_CLASS,
  MAPBOX_CTRL_Z_INDEX,
  MAP_FADE_BOTTOM,
  MAP_FADE_COMPACT_CLASS,
  MAP_FADE_LEFT,
  MAP_FADE_MOTION_DELAY,
  MAP_FADE_MOTION_DURATION,
  MAP_FADE_TOP,
  MAP_FADE_WIDE_CLASS,
  MAP_FADE_Z_INDEX,
  SEARCH_MAP_LEFT_FADE_POS,
  SEARCH_MAP_LEFT_FADE_SIZE,
  compactDetailHeroPx,
} from './config'
import {
  mapFadeGradient,
  mapFadeOverlayCss,
  mapFadeOverlayMotion,
  overlayCtrlBottomOffsetForMobile,
  overlayCtrlBottomOffsetForTablet,
  overlayCtrlBottomOffsetForWeb,
  overlayForMobile,
  overlayForTablet,
  overlayForViewport,
  overlayForWeb,
  overlaySurfaceForSession,
} from './overlay'

const dir = dirname(fileURLToPath(import.meta.url))

function css(surface: Parameters<typeof mapFadeOverlayCss>[0]) {
  return mapFadeOverlayCss(surface) as Record<string, Record<string, unknown>>
}

describe('overlaySurfaceForSession', () => {
  it('keeps the search wash until the detail route is on screen', () => {
    expect(
      overlaySurfaceForSession({
        onSearchPath: true,
        onDetailPath: false,
        overlayAhead: null,
      }),
    ).toBe('search')
    expect(
      overlaySurfaceForSession({
        onSearchPath: false,
        onDetailPath: true,
        overlayAhead: null,
      }),
    ).toBe('taskDetail')
  })

  it('starts the search wash before search mounts when leaving detail', () => {
    expect(
      overlaySurfaceForSession({
        onSearchPath: false,
        onDetailPath: true,
        overlayAhead: 'search',
      }),
    ).toBe('search')
  })
})

describe('overlayForMobile / overlayForTablet / overlayForWeb', () => {
  it('keeps compact bottom wash on phone and tablet, wide wash on web', () => {
    expect(overlayForMobile('search')).toEqual({
      topH: COMPACT_SEARCH_TOP_H,
      topImage: MAP_FADE_TOP,
      bottomH: COMPACT_SEARCH_BOTTOM_H,
      bottomImage: MAP_FADE_BOTTOM,
      bottomPos: '0px',
    })
    expect(overlayForTablet('search')).toEqual(overlayForMobile('search'))
    expect(overlayForMobile('taskDetail')).toEqual({
      topH: '0px',
      topImage: MAP_FADE_TOP,
      bottomH: COMPACT_DETAIL_BOTTOM_H,
      bottomImage: MAP_FADE_BOTTOM,
      bottomPos: '0px',
    })
    expect(overlayForTablet('taskDetail')).toEqual(
      overlayForMobile('taskDetail'),
    )
    expect(overlayForWeb('search')).toEqual({
      leftW: SEARCH_MAP_LEFT_FADE_SIZE,
      leftPos: SEARCH_MAP_LEFT_FADE_POS,
      bottomH: '0%',
      leftImage: MAP_FADE_LEFT,
      bottomImage: mapFadeGradient('bottom'),
    })
    expect(overlayForWeb('taskDetail').leftW).toBe(DETAIL_MAP_LEFT_FADE_SIZE)
    expect(overlayForWeb('taskDetail').bottomH).toBe(
      DETAIL_MAP_BOTTOM_FADE_SIZE,
    )
    expect(overlayForViewport('mobile', 'search')).toEqual(
      overlayForMobile('search'),
    )
    expect(overlayForViewport('tablet', 'taskDetail')).toEqual(
      overlayForTablet('taskDetail'),
    )
    expect(overlayForViewport('web', 'search')).toEqual(overlayForWeb('search'))
  })

  it('lifts Mapbox chrome on phone and tablet only', () => {
    expect(overlayCtrlBottomOffsetForMobile()).toContain('8.75rem')
    expect(overlayCtrlBottomOffsetForTablet()).toBe(
      overlayCtrlBottomOffsetForMobile(),
    )
    expect(overlayCtrlBottomOffsetForWeb()).toBeUndefined()
  })
})

describe('the compact task-detail hero', () => {
  const phone = (height: number) =>
    compactDetailHeroPx(height, COMPACT_DETAIL_HERO_PX.base)
  const tablet = (height: number) =>
    compactDetailHeroPx(height, COMPACT_DETAIL_HERO_PX.md)

  it('is 420 on a phone and 480 on a tablet, and less on a short window (FE-685)', () => {
    expect(COMPACT_DETAIL_HERO_H).toEqual({
      base: 'clamp(280px, 72svh, 420px)',
      md: 'clamp(280px, 72svh, 480px)',
    })
  })

  it('tells the camera the height that is drawn', () => {
    expect(phone(844)).toBe(420)
    expect(tablet(1180)).toBe(480)
    // A phone held sideways, 844 and 667 wide.
    expect(tablet(390)).toBe(281)
    expect(phone(375)).toBe(280)
    // The smallest upright phone, and a page zoomed in to 400%.
    expect(phone(568)).toBe(409)
    expect(phone(256)).toBe(280)
  })

  it('keeps the 420 and 480 from a window 583 and 667 tall', () => {
    expect([phone(582), phone(583)]).toEqual([419, 420])
    expect([tablet(665), tablet(667)]).toEqual([479, 480])
  })
})

describe('mapFadeGradient', () => {
  it('puts full white on the window side and 0 facing the content', () => {
    expect(
      mapFadeGradient('left').startsWith('linear-gradient(to right,'),
    ).toBe(true)
    expect(
      mapFadeGradient('bottom').startsWith('linear-gradient(to top,'),
    ).toBe(true)
    expect(
      mapFadeGradient('left').endsWith('rgba(255, 255, 255, 0) 100%)'),
    ).toBe(true)
  })
})

describe('overlayCss', () => {
  it('adds a search top band and keeps the bottom band sizes', () => {
    const search = css('search')
    const detail = css('taskDetail')
    const compactSearch = search[`& .${MAP_FADE_COMPACT_CLASS}`]
    const compactDetail = detail[`& .${MAP_FADE_COMPACT_CLASS}`]
    const searchTop = compactSearch['& [data-map-fade="top"]'] as Record<
      string,
      unknown
    >
    const searchBottom = compactSearch['& [data-map-fade="bottom"]'] as Record<
      string,
      unknown
    >
    const detailBottom = compactDetail['& [data-map-fade="bottom"]'] as Record<
      string,
      unknown
    >

    expect(compactSearch.display).toMatchObject({ base: 'block', lg: 'none' })
    expect(compactSearch.zIndex).toBe(MAP_FADE_Z_INDEX)
    expect(MAP_FADE_Z_INDEX).toBeGreaterThan(Number(PIN_Z_INDEX.selected))
    expect(MAPBOX_CTRL_Z_INDEX).toBeGreaterThan(MAP_FADE_Z_INDEX)
    expect(search[`& .${MAPBOX_CTRL_CONTAINER_CLASS}`]).toMatchObject({
      zIndex: MAPBOX_CTRL_Z_INDEX,
    })
    expect(MAPBOX_CTRL_CONTAINER_CLASS).toBe('mapboxgl-control-container')
    // FE-208: the top band mirrors the bottom wash, on search only.
    expect(searchTop.height).toEqual({ base: '200px', md: '200px' })
    expect(searchTop.backgroundImage).toEqual({
      base: MAP_FADE_TOP,
      md: MAP_FADE_TOP,
    })
    expect(MAP_FADE_TOP.startsWith('linear-gradient(to bottom,')).toBe(true)
    expect(searchBottom.height).toEqual({
      base: overlayForMobile('search').bottomH,
      md: overlayForTablet('search').bottomH,
    })
    expect(detailBottom.height).toEqual({
      base: overlayForMobile('taskDetail').bottomH,
      md: overlayForTablet('taskDetail').bottomH,
    })
    expect(searchBottom.backgroundImage).toEqual({
      base: MAP_FADE_BOTTOM,
      md: MAP_FADE_BOTTOM,
    })
    expect(detailBottom.backgroundImage).toEqual({
      base: MAP_FADE_BOTTOM,
      md: MAP_FADE_BOTTOM,
    })
    expect(detailBottom.bottom).toEqual({
      base: overlayForMobile('taskDetail').bottomPos,
      md: overlayForTablet('taskDetail').bottomPos,
    })
    expect(detailBottom.top).toBe('auto')
    expect(searchBottom.bottom).toEqual({
      base: overlayForMobile('search').bottomPos,
      md: overlayForTablet('search').bottomPos,
    })
    expect(searchBottom.top).toBe('auto')
    expect(searchBottom.transitionDelay).toBe('0ms')
    expect(detailBottom.transitionDelay).toBe(MAP_FADE_MOTION_DELAY)
    expect(COMPACT_DETAIL_BOTTOM_H).toBe('0%')
    expect(COMPACT_SEARCH_BOTTOM_H).toBe('40%')
    expect(MAP_FADE_BOTTOM).toContain('0.5) 48%')
  })

  it('keeps the desktop left wash on a separate wide element', () => {
    const search = css('search')
    const detail = css('taskDetail')
    const wideSearch = search[`& .${MAP_FADE_WIDE_CLASS}`]
    const wideDetail = detail[`& .${MAP_FADE_WIDE_CLASS}`]
    const searchLeft = wideSearch['& [data-map-fade="left"]'] as Record<
      string,
      unknown
    >
    const detailLeft = wideDetail['& [data-map-fade="left"]'] as Record<
      string,
      unknown
    >
    const searchBottom = wideSearch['& [data-map-fade="bottom"]'] as Record<
      string,
      unknown
    >
    const detailBottom = wideDetail['& [data-map-fade="bottom"]'] as Record<
      string,
      unknown
    >

    expect(wideSearch.display).toMatchObject({ base: 'none', lg: 'block' })
    expect(searchLeft.width).toBe(overlayForWeb('search').leftW)
    expect(searchLeft.left).toBe(overlayForWeb('search').leftPos)
    expect(SEARCH_MAP_LEFT_FADE_SIZE).toBe('50%')
    expect(SEARCH_MAP_LEFT_FADE_POS).toBe('0')
    expect(detailLeft.width).toBe(overlayForWeb('taskDetail').leftW)
    expect(searchBottom.height).toBe(overlayForWeb('search').bottomH)
    expect(detailBottom.height).toBe(overlayForWeb('taskDetail').bottomH)
    expect(searchLeft.transitionProperty).toBe(
      mapFadeOverlayMotion.transitionProperty,
    )
    expect(mapFadeOverlayMotion.transitionProperty).toContain('bottom')
    expect(searchLeft.transitionDuration).toBe(MAP_FADE_MOTION_DURATION)
    expect(searchLeft.transitionDelay).toBe('0ms')
    expect(detailLeft.transitionDelay).toBe(MAP_FADE_MOTION_DELAY)
    expect(JSON.stringify(searchLeft['@starting-style'])).toContain('0px')
  })

  it('is wired onto the shared marketplace map host and mounted in the canvas', () => {
    const host = readFileSync(
      join(dir, '../../../context/MarketplaceMapSession.tsx'),
      'utf8',
    )
    const overlay = readFileSync(join(dir, 'overlay.ts'), 'utf8')
    const controller = readFileSync(
      join(dir, '../../taskMap/controller.ts'),
      'utf8',
    )
    const searchLayout = readFileSync(
      join(dir, '../../../search/components/layout/SearchLayouts.tsx'),
      'utf8',
    )
    expect(host).toContain('overlaySurfaceForSession')
    expect(host).toContain('mapFadeOverlayCss(overlaySurface)')
    expect(host).toContain('prepareBrowse')
    const back = readFileSync(
      join(dir, '../../../tasks/[slug]/helpers/useTaskBack.ts'),
      'utf8',
    )
    expect(back).toContain('prepareBrowse')
    expect(controller).toContain('mountMapFadeOverlay')
    expect(controller).toContain('getContainer()')
    expect(overlay).toContain('MAP_FADE_COMPACT_CLASS')
    expect(overlay).toContain('MAP_FADE_WIDE_CLASS')
    expect(overlay).toContain('overlayForMobile')
    expect(overlay).toContain('overlayForTablet')
    expect(overlay).toContain('overlayForWeb')
    expect(overlay).toContain('overlayForViewport')
    expect(searchLayout).not.toContain('linear-gradient')
    const statusHeader = readFileSync(
      join(dir, '../../../tasks/[slug]/components/layout/StatusHeader.tsx'),
      'utf8',
    )
    expect(statusHeader).toContain('COMPACT_DETAIL_HERO_H')
    expect(statusHeader).not.toContain('MAP_FADE_BOTTOM')
    expect(statusHeader).not.toContain('MARKETPLACE_MAP_MOTION_DELAY')
    const tabLayout = readFileSync(
      join(
        dir,
        '../../../tasks/[slug]/components/layout/TaskDetailTabLayout.tsx',
      ),
      'utf8',
    )
    // The title's wash covers the title and a short fade above it (FE-524).
    expect(tabLayout).toContain('MAP_FADE_TITLE')
    expect(tabLayout).not.toContain('MAP_FADE_BOTTOM')
    expect(tabLayout).toContain('COMPACT_TITLE_FADE_CSS')
  })
})
