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
 *
 * An item on its way carries `data-travels="up"` or `"down"`, for a list whose
 * items would show through each other as they pass. With `sameItems`, nothing
 * travels when an item came or went (a search, a filter): only a new order of
 * the same ones does.
 */
export function useReorderTravel(
  listRef: RefObject<HTMLElement | null>,
  order: string,
  { sameItems = false }: { sameItems?: boolean } = {},
) {
  const tops = useRef(new Map<HTMLElement, number>())
  const travels = useRef(new WeakMap<HTMLElement, Animation>())

  // biome-ignore lint/correctness/useExhaustiveDependencies: `order` is the trigger; positions are read from the DOM
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const last = tops.current
    const next = new Map<HTMLElement, number>()
    for (const child of Array.from(list.children)) {
      if (child instanceof HTMLElement) next.set(child, child.offsetTop)
    }
    tops.current = next
    const same =
      next.size === last.size && [...next.keys()].every((el) => last.has(el))
    if (reduced || (sameItems && !same)) return
    for (const [child, top] of next) {
      const before = last.get(child)
      if (before == null || before === top) continue
      const travel = child.animate(
        [
          { transform: `translateY(${before - top}px)` },
          { transform: 'translateY(0)' },
        ],
        { duration: TRAVEL_MS, easing: sdlMotion.easing.travel },
      )
      travels.current.set(child, travel)
      child.dataset.travels = before > top ? 'up' : 'down'
      travel.onfinish = () => {
        // A newer order may have sent it on its way again.
        if (travels.current.get(child) === travel) delete child.dataset.travels
      }
    }
  }, [listRef, order, sameItems])
}
