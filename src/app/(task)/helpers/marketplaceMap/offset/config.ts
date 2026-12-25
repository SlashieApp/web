/**
 * Camera padding (Mapbox `padding`) that frames the pin in the visible map
 * window. Used on **task-detail** camera only — `/search` browse selection
 * keeps a pin on lat/lng and frames with `leftViewportPadding`, not this
 * inset. Compact (phone + tablet) uses a top hero band; web view pushes the
 * pin into the top-right quadrant beside the content column.
 *
 * `approximate` frames the privacy circle in its own window beside its pill
 * (`approxFrame.ts`, FE-472). Search selected markers must stay `exact` (pin,
 * not zone).
 */

import { COMPACT_DETAIL_HERO_PX } from '../overlay/config'

export type OffsetMapVariant = 'exact' | 'approximate'

export type OffsetPadding = {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

export type OffsetCompactRecipe = {
  top: number
  right: number
  /** The hero at its full height; a short window has less (`compactDetailHeroPx`). */
  heroMax: number
}

export type OffsetWebRecipe = {
  top: number
  right: number
  leftRatio: number
  bottomRatio: Record<OffsetMapVariant, number>
}

export const OFFSET_MOBILE: OffsetCompactRecipe = {
  top: 48,
  right: 20,
  heroMax: COMPACT_DETAIL_HERO_PX.base,
}

/** Tablet uses the same compact framing; only the hero band is taller. */
export const OFFSET_TABLET: OffsetCompactRecipe = {
  ...OFFSET_MOBILE,
  heroMax: COMPACT_DETAIL_HERO_PX.md,
}

export const OFFSET_WEB: OffsetWebRecipe = {
  top: 58,
  right: 20,
  leftRatio: 0.5,
  bottomRatio: {
    exact: 0.58,
    approximate: 0.66,
  },
}
