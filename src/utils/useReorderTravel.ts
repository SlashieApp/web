'use client'

import { type RefObject, useLayoutEffect, useRef } from 'react'

import { sdlMotion } from '@/theme/styles'

const TRAVEL_MS = Number.parseInt(sdlMotion.duration.travel, 10)

/**
 * A list whose items change order (a sort) moves each item to its new place
 * instead of swapping them in one frame (FE-623). Each child that ends up
 * somewhere else travels there from where it was, on the `travel` tokens.
 *
 * The children must keep their identity across the change (stable React
 * keys). `order` is anything that changes when the order does. Positions are
 * read from layout (`offsetTop`), so a transform in flight does not skew them.
 * Reduced motion: the new order shows at once.
 */
export function useReorderTravel(
  listRef: RefObject<HTMLElement | null>,
  order: string,
) {
  const tops = useRef(new Map<Element, number>())

  // biome-ignore lint/correctness/useExhaustiveDependencies: `order` is the trigger; positions are read from the DOM
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const next = new Map<Element, number>()
    for (const child of Array.from(list.children)) {
      if (!(child instanceof HTMLElement)) continue
      const top = child.offsetTop
      next.set(child, top)
      const before = tops.current.get(child)
      if (reduced || before == null || before === top) continue
      child.animate(
        [
          { transform: `translateY(${before - top}px)` },
          { transform: 'translateY(0)' },
        ],
        { duration: TRAVEL_MS, easing: sdlMotion.easing.travel },
      )
    }
    tops.current = next
  }, [listRef, order])
}
