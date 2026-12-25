import { FINGER_MQ } from '@/theme/breakpoints'

/**
 * For stories that need a real Mapbox map without a key or the network: its
 * requests are answered here with an empty style. Story helpers, not part of
 * the app.
 */

const EMPTY_STYLE = JSON.stringify({ version: 8, sources: {}, layers: [] })

export const STORY_MAP_TOKEN = 'pk.story'

/** A `beforeEach`: `finger` also answers as a small touch screen. */
export function storyMapbox({ finger = false } = {}) {
  return () => {
    const realFetch = window.fetch
    const realMatchMedia = window.matchMedia
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      if (!url.includes('mapbox.com')) return realFetch(input, init)
      return Promise.resolve(
        new Response(url.includes('/styles/') ? EMPTY_STYLE : '{}'),
      )
    }
    if (finger) {
      window.matchMedia = (query) =>
        realMatchMedia.call(
          window,
          query === FINGER_MQ
            ? 'all'
            : query.startsWith('(width >=')
              ? 'not all'
              : query,
        )
    }
    return () => {
      window.fetch = realFetch
      window.matchMedia = realMatchMedia
    }
  }
}

/** Mapbox's two-finger hint, and whether one finger is left to the page. */
export function twoFingerParts(root: HTMLElement) {
  return {
    hint: root.querySelector('.mapboxgl-touch-pan-blocker')?.textContent,
    pageScrolls: Boolean(root.querySelector('.mapboxgl-scrollable-page')),
  }
}
