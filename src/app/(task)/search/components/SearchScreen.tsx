'use client'

import { Box, useBreakpointValue } from '@chakra-ui/react'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import { isGoingBack } from '@/utils/usePlaceMemory'

import { BrowseGeolocationInit } from '../../components/analytics/BrowseGeolocationInit'
import { TaskBrowseProvider } from '../../context/TaskBrowseProvider'
import {
  readSearchPick,
  rememberListOpen,
  wasListOpen,
} from '../../helpers/openTaskDetailFromBrowse'
import {
  parseSearchUrlState,
  referenceFromSearchUrlState,
} from '../helpers/searchQueryParams'
import { SearchRefreshListener } from './SearchRefreshListener'
import { SearchUrlSync } from './SearchUrlSync'
import { MobileSearchLayout, WebSearchLayout } from './layout/SearchLayouts'
import { SearchMapLayer } from './map/SearchMapLayer'

/**
 * Map-first task search: map + search panel (desktop) or sheet (mobile),
 * sharing one search / date / budget filter.
 *
 * It opens on the address as it is now, not on what the server read: the
 * browser's Back draws the page again as it first came, before the search was
 * typed, while the address has it (`SearchUrlSync`). Back also picks the card
 * that was picked, and on a phone opens the list again if the task was opened
 * there; any other arrival picks none and shows the map (FE-746).
 */
export function SearchScreen() {
  const isDesktopSplit =
    useBreakpointValue({ base: false, lg: true }, { fallback: 'base' }) ?? false

  const searchParams = useSearchParams()
  const [initial] = useState(() =>
    parseSearchUrlState(Object.fromEntries(searchParams)),
  )
  const [back] = useState(() =>
    isGoingBack()
      ? { selectedTaskId: readSearchPick(), listOpen: wasListOpen() }
      : null,
  )
  useEffect(() => {
    if (!back) rememberListOpen(false)
  }, [back])
  const seededReference = referenceFromSearchUrlState(initial)

  return (
    <TaskBrowseProvider
      initialTasks={[]}
      isDesktop={isDesktopSplit}
      initialState={{
        reference: seededReference,
        radiusMiles: initial.radiusMiles,
        searchText: initial.taskSearchText,
        dateFilter: initial.dateFilter,
        budget: initial.budget,
        ...back,
      }}
    >
      {seededReference ? null : <BrowseGeolocationInit />}
      <SearchUrlSync />
      <SearchRefreshListener />
      <Box
        flex={1}
        w="full"
        minW={0}
        minH={0}
        // Fill the shell main padding box on mobile so the map stays full-bleed
        // under the glass nav. The carousel is offset above the pill separately.
        pointerEvents="none"
        position={{ base: 'absolute', lg: 'relative' }}
        inset={{ base: 0, lg: 'auto' }}
        height={{ base: 'auto', lg: '100%' }}
        display="flex"
        flexDirection="column"
        overflow="hidden"
      >
        <SearchMapLayer isDesktop={isDesktopSplit} />
        {/* Both form factors stay mounted. CSS (not `useBreakpointValue`)
            picks the visible chrome so SSR/first paint matches the viewport
            instead of flashing the mobile carousel skeleton on desktop. */}
        <WebSearchLayout />
        <MobileSearchLayout />
      </Box>
    </TaskBrowseProvider>
  )
}
