import { describe, expect, it } from 'vitest'

import { fluid, fluidAt } from './fluid'

/** Works out a `clamp(a rem, b rem + c vw, d rem)` at a window width, in px. */
function clampAt(value: string, windowWidth: number): number {
  const [, min, intercept, slope, max] = value
    .match(/^clamp\(([\d.]+)rem, (-?[\d.]+)rem \+ ([\d.]+)vw, ([\d.]+)rem\)$/)
    ?.map(Number) as [number, number, number, number, number]
  const size = intercept * 16 + (slope * windowWidth) / 100
  return Math.min(max * 16, Math.max(min * 16, size))
}

describe('fluid', () => {
  it('writes a clamp whose every part keeps a rem', () => {
    expect(fluid(16, 32)).toBe('clamp(1rem, 0.6087rem + 1.7392vw, 2rem)')
    expect(fluid(28, 34)).toBe('clamp(1.75rem, 1.6033rem + 0.6522vw, 2.125rem)')
  })

  it.each([
    [16, 32],
    [24, 28],
    [28, 34],
    [44, 72],
    [56, 128],
  ])(
    '%i to %i: the first at 360, the second at 1280, straight between',
    (min, max) => {
      const value = fluid(min, max)
      for (const width of [320, 360, 390, 768, 820, 1024, 1280, 1920]) {
        expect(clampAt(value, width), `${width}px`).toBeCloseTo(
          fluidAt(min, max, width),
          1,
        )
      }
      expect(clampAt(value, 320)).toBe(min)
      expect(clampAt(value, 360)).toBeCloseTo(min, 1)
      expect(clampAt(value, 1280)).toBe(max)
      expect(clampAt(value, 1920)).toBe(max)
    },
  )

  it('refuses a size that a reader could not zoom to 200%, or that shrinks', () => {
    expect(() => fluid(16, 64)).toThrow()
    expect(() => fluid(32, 16)).toThrow()
  })
})
