'use client'

import { useI11n } from '@/i18n/useI11n'

import bag from '../i11n.json'

/**
 * For a finger (`FINGER_MQ`) a small map takes two to move, so one still
 * scrolls the page (Mapbox's `cooperativeGestures`, FE-753). This lifts its
 * hints over a centre pin, which would cross their words. Spread into the map
 * box's `css`.
 */
export function mapGestureHintCss(zIndex: number) {
  return {
    '& .mapboxgl-touch-pan-blocker, & .mapboxgl-scroll-zoom-blocker': {
      zIndex,
    },
  }
}

/**
 * The hints Mapbox shows for those gestures, in the reader's language: the
 * map's `locale` option.
 */
export function useMapGestureLocale() {
  const words = useI11n(bag).location
  return {
    'TouchPanBlocker.Message': words.twoFingers,
    'ScrollZoomBlocker.CtrlMessage': words.ctrlScroll,
    'ScrollZoomBlocker.CmdMessage': words.cmdScroll,
  }
}
