import { useSyncExternalStore } from 'react'

import { COMPACT_MQ, PHONE_MQ, SHORT_MQ, TOUCH_MQ } from '@/theme/breakpoints'

/**
 * A phone used by touch: a finger is the only way in, and the screen is a
 * phone's, upright or on its side. It asks the screen and the pointer, never
 * the browser's name, so a tablet, a touch laptop and a narrow window with a
 * mouse keep Mapbox's +/−, and a phone gets them when a mouse is plugged in.
 */
export const TOUCH_PHONE_MQ = `${TOUCH_MQ} and (not (any-pointer: fine)) and (${PHONE_MQ} or (${SHORT_MQ} and ${COMPACT_MQ}))`

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(TOUCH_PHONE_MQ)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Hydration-safe: false on the server snapshot, then the real screen, live. */
export function useIsTouchMobileDevice(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(TOUCH_PHONE_MQ).matches,
    () => false,
  )
}
