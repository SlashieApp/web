'use client'

import { useCallback, useRef } from 'react'

import { findScrollParent } from './findScrollParent'

const STORE_KEY = 'slashie.places'
/** Enough for a long walk back; the oldest goes first. */
export const PLACES_KEPT = 20
/** How long rows still being drawn can move a restore along. */
const SETTLE_MS = 2000
/** The person doing something: from here the page's place is theirs. */
const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
/** Tab, and the keys held down with another: Shift+Tab, or off to another app. */
const PASSING_KEYS = ['Tab', 'Shift', 'Control', 'Alt', 'Meta']

/** The path being gone back to. An arrival anywhere else is a fresh visit. */
let backTo: string | null = null

/** `width`: the window's, as it was kept. Older ones have none. */
type Place = [address: string, top: number, width?: number]

const pathOf = (href: string) => new URL(href, window.location.origin).pathname

const currentAddress = () => window.location.pathname + window.location.search

// Storage can be blocked (private browsing): every place is then the top.
function readPlaces(): Place[] {
  try {
    const places = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? '[]')
    return Array.isArray(places) ? places : []
  } catch {
    return []
  }
}

export function readPlace(address: string): number {
  return readPlaces().find(([saved]) => saved === address)?.[1] ?? 0
}

/** Kept with the phone the other way up: other rows are at that place now. */
function wasTurned(address: string): boolean {
  const width = readPlaces().find(([saved]) => saved === address)?.[2]
  return width !== undefined && width !== window.innerWidth
}

/** The top is not kept, as it is where a page starts, unless `evenTop`. */
export function savePlace(address: string, top: number, evenTop = false) {
  const places = readPlaces().filter(([saved]) => saved !== address)
  if (top > 0 || evenTop) {
    places.push([address, Math.round(top), window.innerWidth])
  }
  try {
    sessionStorage.setItem(
      STORE_KEY,
      JSON.stringify(places.slice(-PLACES_KEPT)),
    )
  } catch {
    // Nothing to remember it in.
  }
}

/** For logging out: the next person on this tab starts at the top. */
export function clearPlaces() {
  backTo = null
  try {
    sessionStorage.removeItem(STORE_KEY)
  } catch {
    // Nothing was kept.
  }
}

/** A page's own Back says where it is going; the browser's is heard by itself. */
export function markBack(href: string) {
  backTo = pathOf(href)
}

/** Whether a Back is still arriving: nothing done since but Try again, if it failed. */
export function isGoingBack(): boolean {
  return backTo !== null
}

/** A sideways swipe (the trackpad's Back) is not scrolling the page. */
function isSideways(event: Event): boolean {
  if (event.type !== 'wheel') return false
  const { deltaX, deltaY } = event as WheelEvent
  return Math.abs(deltaX) > Math.abs(deltaY)
}

/**
 * While a card says they couldn't load: Try again on it leads back to the
 * place, so pressing it, or a key on the way to it, is not taking over.
 */
function isForTryAgain(event: Event): boolean {
  if (event instanceof KeyboardEvent && PASSING_KEYS.includes(event.key))
    return true
  const { target } = event
  return target instanceof Element && target.closest('[role="alert"]') !== null
}

/**
 * Listens for which arrivals are by Back. Once per document, never removed.
 * The router draws the page it goes back to as it hears `popstate`, so this
 * has to hear it first: the root providers load this module (`apolloClient`
 * clears the places at log out), and the router listens once they are drawn.
 */
function watchArrivals(target: Window) {
  target.addEventListener('popstate', () => {
    backTo = target.location.pathname
  })
  const forget = (event: Event) => {
    if (!isSideways(event) && !isForTryAgain(event)) backTo = null
  }
  for (const type of INPUTS) {
    target.addEventListener(type, forget, { capture: true, passive: true })
  }
  // A link is a fresh visit, on that card too. (A page's own Back marks itself
  // after this.)
  const open = ({ target: pressed }: Event) => {
    if (pressed instanceof Element && pressed.closest('a')) backTo = null
  }
  target.addEventListener('click', open, { capture: true })
  // A Back that loaded the document afresh, such as from another site.
  const [load] = target.performance.getEntriesByType(
    'navigation',
  ) as PerformanceNavigationTiming[]
  if (load?.type === 'back_forward') markBack(load.name)
}

if (typeof window !== 'undefined') watchArrivals(window)

type PageState = {
  /** All its rows are drawn, or it has said there are none. */
  ready: boolean
  /** A card says they couldn't load. It is a `role="alert"`. */
  failed: boolean
  /**
   * For a pane that is not the page's own, such as a list in a sheet over it:
   * its place is kept under this name, beside the page's. Unless by Back it
   * opens where the page puts it.
   */
  name?: string
  /**
   * Back at a place that was kept with the phone the other way up: puts what
   * they left from in view. The same function on every draw.
   */
  onTurned?: () => void
}

/**
 * Keeps a scroll pane's place by address, and puts the person back there when
 * they arrive by Back; any other arrival starts at the top. Give the ref to an
 * element inside the pane (the nearest scrolling ancestor). A page that failed
 * keeps the place it was going back to, so Try again still leads there.
 */
export function usePlaceMemory({ ready, failed, name, onTurned }: PageState) {
  // The page as it arrived. `restore` is the place still to go back to: unset
  // until it is known whether this is a Back, null when there is none.
  const arrival = useRef<{
    path: string
    address: string
    restore?: number | null
    turned?: boolean
  } | null>(null)

  return useCallback(
    (node: HTMLElement | null) => {
      if (!node) return
      const pane = findScrollParent(node) ?? document.documentElement
      const addressNow = () => currentAddress() + (name ? `#${name}` : '')
      // Read now: the page may rewrite its own address once it has drawn.
      arrival.current ??= {
        path: window.location.pathname,
        address: addressNow(),
      }
      const place = arrival.current

      // Not while a restore may be on its way, and never under another page's
      // address: the browser's Back changes it before this page has gone.
      const save = () => {
        if (place.restore !== null) return
        if (window.location.pathname !== place.path) return
        savePlace(addressNow(), pane.scrollTop, Boolean(onTurned))
      }
      let frame = 0
      const takeOver = (event: Event) => {
        if (isSideways(event) || (failed && isForTryAgain(event))) return
        cancelAnimationFrame(frame)
        place.restore = null
        // Where they are as they act: the tap that leaves the page is one.
        save()
      }
      pane.addEventListener('scroll', save, { passive: true })
      for (const type of INPUTS) {
        window.addEventListener(type, takeOver, {
          capture: true,
          passive: true,
        })
      }

      // A frame at a time: after the router's own scroll, and again while late
      // rows make the pane tall enough. A shorter list ends where it ends.
      let until = 0
      const settle = () => {
        if (place.restore === undefined) {
          const back = backTo === place.path
          place.restore = back ? readPlace(place.address) : null
          place.turned = back && wasTurned(place.address)
          if (!back && !name) {
            pane.scrollTop = 0
            savePlace(place.address, 0)
          }
        }
        const target = place.restore
        if (target === null || !ready || failed) return
        until ||= performance.now() + SETTLE_MS
        pane.scrollTop = target
        const there = Math.abs(pane.scrollTop - target) < 1
        if (!there && performance.now() < until) {
          frame = requestAnimationFrame(settle)
          return
        }
        place.restore = null
        if (place.turned) onTurned?.()
      }
      frame = requestAnimationFrame(settle)

      return () => {
        cancelAnimationFrame(frame)
        pane.removeEventListener('scroll', save)
        for (const type of INPUTS) {
          window.removeEventListener(type, takeOver, true)
        }
      }
    },
    [ready, failed, name, onTurned],
  )
}
