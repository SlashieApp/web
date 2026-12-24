/**
 * Fluid sizes (FE-737): a size that grows in a straight line from the
 * narrowest phone we draw for (360) to the width where the page column stops
 * growing (1280), and holds still outside those two.
 *
 * For the page gutters, the space between marketing sections, and page titles.
 * Controls, icons, borders, radii and row heights keep one size: an app whose
 * buttons grow with the window feels like a web page, not a tool.
 *
 * Adapted from the responsive-strategy skill (MIT, (c) 2026 Batuhan Karasakal).
 */
export const FLUID_RANGE_PX = { from: 360, to: 1280 } as const

/**
 * A fluid text size may grow this many times at most. Zooming in narrows the
 * page in CSS px, which shrinks a fluid size, so past this a reader could not
 * reach 200% (WCAG 1.4.4).
 */
export const FLUID_MAX_GROWTH = 2.5

const ROOT_PX = 16

const trimmed = (value: number) => Number.parseFloat(value.toFixed(4))
/** Four decimals too, but never less, so the size is at its larger end by 1280. */
const roundedUp = (value: number) => trimmed(Math.ceil(value * 1e4) / 1e4)
const rem = (px: number) => `${trimmed(px / ROOT_PX)}rem`

/**
 * `fluid(28, 34)`: 28px on a phone, 34px from 1280, as a CSS `clamp()`. Each
 * part keeps a `rem`, so the size also follows the reader's own text size.
 */
export function fluid(minPx: number, maxPx: number): string {
  if (maxPx < minPx || maxPx > minPx * FLUID_MAX_GROWTH) {
    throw new Error(
      `fluid(${minPx}, ${maxPx}): the second size must be 1 to ${FLUID_MAX_GROWTH} times the first`,
    )
  }
  const { from, to } = FLUID_RANGE_PX
  const slope = (maxPx - minPx) / (to - from)
  const intercept = minPx - slope * from
  return `clamp(${rem(minPx)}, ${roundedUp(intercept / ROOT_PX)}rem + ${roundedUp(slope * 100)}vw, ${rem(maxPx)})`
}

/** What {@link fluid} comes to at a window width, in px. For tests and stories. */
export function fluidAt(
  minPx: number,
  maxPx: number,
  windowWidth: number,
): number {
  const { from, to } = FLUID_RANGE_PX
  const along = Math.min(1, Math.max(0, (windowWidth - from) / (to - from)))
  return minPx + (maxPx - minPx) * along
}
