'use client'

import { Box } from '@chakra-ui/react'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'

import { BrowseGeolocationInit } from '@/app/(task)/components/analytics/BrowseGeolocationInit'
import { TaskBrowseProvider } from '@/app/(task)/context/TaskBrowseProvider'
import { PageContainer } from '@ui'

import {
  type WorkerSearchInitialState,
  WorkerSearchProvider,
} from '../context/WorkerSearchProvider'
import {
  parseWorkersUrlState,
  referenceFromWorkersUrlState,
} from '../helpers/workersQueryParams'
import { WorkersUrlSync } from './WorkersUrlSync'
import { WorkersAreaMap } from './layout/WorkersAreaMap'
import { WorkersBackButton } from './layout/WorkersBackButton'
import { WorkersResultsGrid } from './layout/WorkersResultsGrid'
import { WorkersStickySearch } from './layout/WorkersStickySearch'

function WorkersDirectory() {
  return (
    <Box bg="bg.canvas">
      <Box>
        <Box position="relative">
          <WorkersAreaMap />
          <Box
            position="absolute"
            inset={0}
            zIndex={1}
            pointerEvents="none"
            css={{
              background:
                'linear-gradient(to bottom, transparent 45%, rgba(250, 250, 250, 0.72) 78%, var(--chakra-colors-bg-canvas, #FAFAFA) 100%)',
            }}
          />
          <WorkersBackButton />
        </Box>
        <Box
          mt={{ base: '-40px', md: '-3.5rem' }}
          position="relative"
          zIndex={2}
        >
          <WorkersStickySearch />
          <PageContainer pt={{ base: 4, md: 6 }} pb={{ base: 8, md: 10 }}>
            <WorkersResultsGrid />
          </PageContainer>
        </Box>
      </Box>
    </Box>
  )
}

/**
 * Worker directory: area map on top, filters below, results in a grid. It opens
 * on the address as it is now, like `SearchScreen`, so the browser's Back finds
 * the search again.
 */
export function WorkersScreen() {
  const searchParams = useSearchParams()
  const [initial] = useState(() =>
    parseWorkersUrlState(Object.fromEntries(searchParams)),
  )
  const seededReference = referenceFromWorkersUrlState(initial)
  const workerInitial: WorkerSearchInitialState = {
    searchText: initial.searchText,
    verifiedOnly: initial.verifiedOnly,
  }

  return (
    <TaskBrowseProvider
      initialTasks={[]}
      isDesktop={false}
      skipTasksQuery
      initialState={{
        reference: seededReference,
        radiusMiles: initial.radiusMiles,
      }}
    >
      {seededReference ? null : <BrowseGeolocationInit />}
      <WorkerSearchProvider initialState={workerInitial}>
        <WorkersUrlSync />
        <WorkersDirectory />
      </WorkerSearchProvider>
    </TaskBrowseProvider>
  )
}
