'use client'

import { Box } from '@chakra-ui/react'
import { useCallback, useRef, useState } from 'react'

import { SHORT_SEARCH_MQ } from '@/theme/breakpoints'
import { sdlMotion } from '@/theme/styles'
import { PageBleed } from '@ui'

import { useWorkerSearch } from '../../context/WorkerSearchProvider'
import { WorkersSearchBar } from './WorkersSearchBar'

/**
 * Search bar sits over the map, then pins to the top of the scrolling
 * `<main>`. Its background and shadow run edge to edge when it is stuck, but
 * the search itself stays in the page container, on the logo line (R5).
 *
 * It is there halfway down the list too, so a new search goes back to where it
 * docks: the results start right under it (FE-746).
 */
export function WorkersStickySearch() {
  const [stuck, setStuck] = useState(false)
  const cleanupRef = useRef<(() => void) | null>(null)
  const { resultsSearchKey } = useWorkerSearch()
  const shownSearchRef = useRef(resultsSearchKey)

  const dockRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || shownSearchRef.current === resultsSearchKey) return
      shownSearchRef.current = resultsSearchKey
      const pane = node.closest('main')?.getBoundingClientRect()
      if (node.getBoundingClientRect().top < (pane?.top ?? 0)) {
        node.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
    },
    [resultsSearchKey],
  )

  const sentinelRef = useCallback((node: HTMLDivElement | null) => {
    cleanupRef.current?.()
    cleanupRef.current = null
    if (!node) return

    const root = node.closest('main')
    const update = () => {
      const rootTop = root?.getBoundingClientRect().top ?? 0
      // On a very short window the bar scrolls away, so it never docks.
      const bar = node.nextElementSibling
      const pins = !bar || getComputedStyle(bar).position === 'sticky'
      setStuck(pins && node.getBoundingClientRect().bottom <= rootTop + 1)
    }

    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(update, {
            root: root ?? undefined,
            threshold: 0,
          })
    observer?.observe(node)
    root?.addEventListener('scroll', update, { passive: true })
    update()

    cleanupRef.current = () => {
      observer?.disconnect()
      root?.removeEventListener('scroll', update)
    }
  }, [])

  return (
    <>
      <Box ref={sentinelRef} aria-hidden position="relative" h="1px" w="full">
        <Box ref={dockRef} position="absolute" top="100%" />
      </Box>
      <PageBleed
        position="sticky"
        top={0}
        zIndex={20}
        css={{ [`@media ${SHORT_SEARCH_MQ}`]: { position: 'relative' } }}
        data-stuck={stuck ? 'true' : 'false'}
        bg={stuck ? 'bg.canvas' : 'transparent'}
        boxShadow={stuck ? 'e2' : 'none'}
        transitionProperty="background-color, box-shadow"
        transitionDuration={sdlMotion.duration.moderate}
        transitionTimingFunction={sdlMotion.easing.standard}
      >
        <WorkersSearchBar stuck={stuck} />
      </PageBleed>
    </>
  )
}
