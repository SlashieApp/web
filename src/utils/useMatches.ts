import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether the screen matches `query`, kept up to date. False on the server; in
 * the browser it is right from the first draw, as a page gone back to needs.
 */
export function useMatches(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}
