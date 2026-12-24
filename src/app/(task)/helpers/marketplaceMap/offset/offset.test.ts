import { describe, expect, it } from 'vitest'

import { compactDetailHeroPx } from '../overlay/config'
import { COMPACT_CHROME_OVERLAP_PX } from './approxFrame'
import {
  OFFSET_MOBILE,
  OFFSET_TABLET,
  OFFSET_WEB,
  type OffsetPadding,
} from './config'
import {
  marketplaceMapViewPadding,
  offsetPaddingForMobile,
  offsetPaddingForTablet,
  offsetPaddingForWeb,
} from './offset'

describe('offsetPaddingForMobile', () => {
  it('pins the task in the upper hero band', () => {
    const padding = offsetPaddingForMobile(390, 800)
    expect(padding.top).toBe(OFFSET_MOBILE.top)
    expect(padding.bottom).toBe(800 - OFFSET_MOBILE.heroMax)
  })
})

describe('offsetPaddingForTablet', () => {
  it('uses the compact hero-band recipe below lg', () => {
    const padding = offsetPaddingForTablet(800, 800)
    expect(padding.top).toBe(OFFSET_TABLET.top)
    expect(padding.bottom).toBe(800 - OFFSET_TABLET.heroMax)
  })
})

describe('the exact pin on a short window', () => {
  /** Where the camera puts the pin: the middle of what the padding leaves. */
  const pinY = (padding: OffsetPadding | undefined, height: number) => {
    const top = padding?.top ?? 0
    return top + (height - top - (padding?.bottom ?? 0)) / 2
  }

  /** Where the title chrome starts, over the foot of the hero. */
  const titleY = (height: number, fullPx: number) =>
    compactDetailHeroPx(height, fullPx) - COMPACT_CHROME_OVERLAP_PX

  it('stands 38 above the title on a phone held sideways (FE-685)', () => {
    // 844 x 390: the hero is 281, so the title chrome starts at 133.
    const wide = offsetPaddingForTablet(844, 390)
    expect(wide).toEqual({ top: 48, left: 24, right: 20, bottom: 390 - 142 })
    expect(titleY(390, OFFSET_TABLET.heroMax)).toBe(133)
    expect(pinY(wide, 390)).toBe(133 - 38)
    // 667 x 375: the hero is 280, its least.
    const narrow = offsetPaddingForMobile(667, 375)
    expect(narrow).toEqual({ top: 48, left: 24, right: 20, bottom: 375 - 140 })
    expect(pinY(narrow, 375)).toBe(132 - 38)
  })

  it('stands 38 above the title on the smallest upright phone', () => {
    // 320 x 568: the hero is 409, so the title chrome starts at 261.
    const padding = offsetPaddingForMobile(320, 568)
    expect(padding.bottom).toBe(568 - 398)
    expect(pinY(padding, 568)).toBe(261 - 38)
  })

  it('keeps the whole hero as the band from 420 up', () => {
    // 583 tall is the first phone window with the 420 hero.
    expect(offsetPaddingForMobile(390, 583).bottom).toBe(583 - 420)
    // A tablet's hero between 420 and 480: the title starts at 432 - 148.
    const tablet = offsetPaddingForTablet(800, 600)
    expect(tablet.bottom).toBe(600 - 432)
    expect(pinY(tablet, 600)).toBeLessThan(titleY(600, OFFSET_TABLET.heroMax))
  })

  it('never jumps as the window gets shorter or taller', () => {
    // An iPhone SE goes past 583 each time Safari hides or shows its toolbar.
    for (const frame of [offsetPaddingForMobile, offsetPaddingForTablet]) {
      for (let height = 321; height <= 900; height++) {
        const moved =
          pinY(frame(390, height), height) -
          pinY(frame(390, height - 1), height - 1)
        expect(Math.abs(moved)).toBeLessThanOrEqual(1)
      }
    }
  })

  it('counts from under a status banner, where the page starts', () => {
    const none = marketplaceMapViewPadding(844, 390, 'exact')
    const banner = marketplaceMapViewPadding(844, 390, 'exact', undefined, 45)
    expect(pinY(banner, 390)).toBe(pinY(none, 390) + 45)
    // The whole hero keeps today's band.
    expect(marketplaceMapViewPadding(390, 844, 'exact', undefined, 45)).toEqual(
      marketplaceMapViewPadding(390, 844, 'exact'),
    )
  })
})

describe('offsetPaddingForWeb', () => {
  it('frames the pin in the top-right quadrant', () => {
    const padding = offsetPaddingForWeb(1400, 800, 'exact')
    expect(padding.left).toBe(700)
    expect(padding.top).toBe(OFFSET_WEB.top)
    expect(padding.bottom).toBe(Math.round(800 * OFFSET_WEB.bottomRatio.exact))
  })

  it('reserves extra bottom inset only for a detail privacy zone', () => {
    const exact = offsetPaddingForWeb(1400, 800, 'exact')
    const approximate = offsetPaddingForWeb(1400, 800, 'approximate')
    expect(approximate.bottom).toBeGreaterThan(exact.bottom ?? 0)
    expect(OFFSET_WEB.bottomRatio.exact).toBe(0.58)
    expect(OFFSET_WEB.bottomRatio.approximate).toBe(0.66)
  })
})

describe('marketplaceMapViewPadding', () => {
  it('dispatches mobile / tablet / web from width', () => {
    expect(marketplaceMapViewPadding(390, 800, 'exact')?.top).toBe(
      OFFSET_MOBILE.top,
    )
    expect(marketplaceMapViewPadding(800, 800, 'exact')?.top).toBe(
      OFFSET_TABLET.top,
    )
    expect(marketplaceMapViewPadding(1400, 800, 'exact')?.left).toBe(700)
  })
})
