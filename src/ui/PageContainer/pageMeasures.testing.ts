import { fluidAt } from '@/theme/fluid'
import { PAGE_CONTAINER_PX, PAGE_GUTTER_PX } from '@/theme/pageContainer'

/**
 * The layout rules' measures in px, for tests and stories only (the app lays
 * out with the tokens in `theme/pageContainer`). No Storybook import, so unit
 * tests can use it.
 */

/**
 * The page gutter at a viewport width, in px (the container's `px`): 16 up to
 * 360, growing in a straight line to 32 at 1280. A test browser has no notch.
 */
export function pageGutterPx(viewportWidth: number): number {
  return fluidAt(PAGE_GUTTER_PX.min, PAGE_GUTTER_PX.max, viewportWidth)
}

/**
 * The logo line: where the site header's logo, and so every page's own header
 * and content, starts (R1). The container is centred and at most 80rem wide,
 * so it is the gutter plus whatever the viewport has beyond 80rem, halved.
 */
export function logoLineLeft(viewportWidth: number): number {
  const margin = Math.max((viewportWidth - PAGE_CONTAINER_PX) / 2, 0)
  return margin + pageGutterPx(viewportWidth)
}

/** The menu line: where the site header's menu ends (R1), the logo line's mirror. */
export function menuLineRight(viewportWidth: number): number {
  return viewportWidth - logoLineLeft(viewportWidth)
}
