'use client'

import { useEffect, useState } from 'react'

import { TASK_QUOTES_SECTION_ID } from './taskDetailTabs'

/**
 * Compare quotes (FE-682): takes the reader to the quotes on this page, and
 * hands focus to their heading so a keyboard or a screen reader goes too.
 */
export function goToTaskQuotes() {
  const panel = document.getElementById(TASK_QUOTES_SECTION_ID)
  if (!panel) return
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  panel.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
  panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
}

/** A line across the screen, a fifth of the way down. */
const READING_LINE = '-20% 0px -80% 0px'

/**
 * Whether the quotes are what the reader is looking at: they cover the line a
 * fifth of the way down the screen. The pinned Compare quotes steps aside
 * then, since it would take them where they already are, over the quotes' own
 * Accept buttons. On arrival the quotes start lower than that, so it shows.
 */
export function useTaskQuotesInFront(watch: boolean): boolean {
  const [inFront, setInFront] = useState(false)
  useEffect(() => {
    const panel = watch ? document.getElementById(TASK_QUOTES_SECTION_ID) : null
    if (!panel || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => setInFront(entries.at(-1)?.isIntersecting ?? false),
      { rootMargin: READING_LINE },
    )
    observer.observe(panel)
    return () => {
      observer.disconnect()
      setInFront(false)
    }
  }, [watch])
  return inFront
}
