import { COMPACT_DETAIL_HERO_PX, compactDetailHeroPx } from '../overlay/config'
import {
  type MarketplaceMapViewport,
  marketplaceMapViewport,
} from '../viewport'
import { APPROX_PILL_ONE_LINE_PX, approxCircleFrame } from './approxFrame'
import {
  OFFSET_MOBILE,
  OFFSET_TABLET,
  OFFSET_WEB,
  type OffsetCompactRecipe,
  type OffsetMapVariant,
  type OffsetPadding,
} from './config'

/**
 * The pin stands in the middle of this band. In the whole 420 or 480 hero that
 * is 38px or more above the title. Each px a short window takes from the hero
 * takes two from the band, so the pin goes up with the title, still 38px above
 * it, and never jumps when Safari hides its toolbar. A short band counts from
 * the top of the page, which a status banner moves down.
 */
function compactPadding(
  recipe: OffsetCompactRecipe,
  width: number,
  height: number,
  topInset: number,
): OffsetPadding {
  const hero = compactDetailHeroPx(height, recipe.heroMax)
  const missing = COMPACT_DETAIL_HERO_PX.base - hero
  const band =
    missing > 0
      ? { start: topInset, end: topInset + hero - missing }
      : { start: 0, end: hero }
  return {
    top: band.start + recipe.top,
    left: Math.min(24, Math.max(16, Math.round(width * 0.04))),
    right: recipe.right,
    bottom: Math.max(48, height - band.end),
  }
}

/** Phone: keep the pin inside the hero band, above the title over its foot. */
export function offsetPaddingForMobile(
  width: number,
  height: number,
  topInset = 0,
): OffsetPadding {
  return compactPadding(OFFSET_MOBILE, width, height, topInset)
}

/**
 * Tablet: same compact framing as phone; taller hero band matches overlay.
 */
export function offsetPaddingForTablet(
  width: number,
  height: number,
  topInset = 0,
): OffsetPadding {
  return compactPadding(OFFSET_TABLET, width, height, topInset)
}

/**
 * Web view: pin sits in the visible top-right quadrant (left half is content).
 */
export function offsetPaddingForWeb(
  width: number,
  height: number,
  variant: OffsetMapVariant = 'exact',
): OffsetPadding {
  return {
    top: OFFSET_WEB.top,
    left: Math.round(width * OFFSET_WEB.leftRatio),
    right: OFFSET_WEB.right,
    bottom: Math.round(height * OFFSET_WEB.bottomRatio[variant]),
  }
}

export function offsetPaddingForViewport(
  viewport: MarketplaceMapViewport,
  width: number,
  height: number,
  variant: OffsetMapVariant = 'exact',
  pillHeight: number = APPROX_PILL_ONE_LINE_PX,
  /** Where the page starts (banners, header); the frame's default until measured. */
  topInset?: number,
): OffsetPadding {
  // The privacy circle has its own window, beside its pill (FE-472).
  if (variant === 'approximate') {
    return approxCircleFrame({
      viewport,
      width,
      height,
      pillHeight,
      topInset,
    }).padding
  }
  if (viewport === 'web') return offsetPaddingForWeb(width, height, variant)
  if (viewport === 'tablet') {
    return offsetPaddingForTablet(width, height, topInset)
  }
  return offsetPaddingForMobile(width, height, topInset)
}

export function marketplaceMapViewPadding(
  width: number,
  height: number,
  variant: OffsetMapVariant,
  /** The approximate pill's measured height; one line until measured. */
  pillHeight?: number,
  /** Where the page starts (banners, header), measured by the host. */
  topInset?: number,
): OffsetPadding | undefined {
  if (width <= 0 || height <= 0) return undefined
  return offsetPaddingForViewport(
    marketplaceMapViewport(width),
    width,
    height,
    variant,
    pillHeight,
    topInset,
  )
}
