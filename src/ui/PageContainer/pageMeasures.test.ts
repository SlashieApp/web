import { describe, expect, it } from 'vitest'

import {
  logoLineLeft,
  menuLineRight,
  pageGutterPx,
} from './pageMeasures.testing'

describe('pageGutterPx', () => {
  it('is 16 on a phone and 32 from the width where the column stops', () => {
    expect(pageGutterPx(320)).toBe(16)
    expect(pageGutterPx(360)).toBe(16)
    expect(pageGutterPx(1280)).toBe(32)
    expect(pageGutterPx(1920)).toBe(32)
  })

  it('grows with the window in between, with no step', () => {
    expect(pageGutterPx(820)).toBe(24)
    expect(pageGutterPx(768)).toBeCloseTo(23.1, 1)
    expect(pageGutterPx(1024)).toBeCloseTo(27.55, 1)
    for (let width = 361; width <= 1280; width += 1) {
      const step = pageGutterPx(width) - pageGutterPx(width - 1)
      expect(step).toBeGreaterThan(0)
      expect(step).toBeLessThan(0.02)
    }
  })
})

describe('logo and menu lines', () => {
  it('is the gutter while the viewport is narrower than the container', () => {
    expect(logoLineLeft(360)).toBe(16)
    expect(logoLineLeft(820)).toBe(24)
    expect(logoLineLeft(1280)).toBe(32)
  })

  it('adds half of what the viewport has beyond 80rem', () => {
    // Measured on the real header in the layout audit.
    expect(logoLineLeft(1366)).toBe(75)
    expect(logoLineLeft(1920)).toBe(352)
  })

  it('mirrors the logo line on the right', () => {
    expect(menuLineRight(360)).toBe(344)
    expect(menuLineRight(1366)).toBe(1291)
    expect(menuLineRight(1920)).toBe(1568)
  })
})
