'use client'

import { Box, HStack } from '@chakra-ui/react'
import { LuSlidersHorizontal } from 'react-icons/lu'

import { useTaskBrowseData } from '@/app/(task)/context/TaskBrowseProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlMotion } from '@/theme/styles'
import { Button, Card } from '@ui'

import { useWorkerSearch } from '../../context/WorkerSearchProvider'
import {
  buildWorkerActiveFilterTags,
  workersDistanceLabel,
} from '../../helpers/workerSearchHelpers'
import bag from '../../i11n.json'
import {
  WorkersAreaInput,
  WorkersDistanceControl,
  WorkersSkillsInput,
  WorkersVerifiedToggle,
} from '../ui/WorkersSearchFields'
import { WorkersFiltersDrawer } from './WorkersFiltersDrawer'

export function WorkersSearchBar({ stuck = false }: { stuck?: boolean }) {
  const t = useI11n(bag)
  const {
    areaLocationInput,
    referenceLocation,
    commitAreaLocationSearch,
    submitBrowseFilters,
    syncDraftFiltersFromSubmitted,
    radiusMiles,
    submittedRadiusMiles,
  } = useTaskBrowseData()
  const {
    submitWorkerFilters,
    syncWorkerDraftFromSubmitted,
    setIsFilterOpen,
    workerSearchInput,
    verifiedOnly,
    submittedWorkerSearchText,
    submittedVerifiedOnly,
  } = useWorkerSearch()

  // Search is green while there is something new to search for, so the page has
  // one green button: Search then, or what the page itself offers.
  const hasChanges =
    areaLocationInput.trim() !== referenceLocation.label ||
    radiusMiles !== submittedRadiusMiles ||
    workerSearchInput.trim() !== submittedWorkerSearchText ||
    verifiedOnly !== submittedVerifiedOnly

  const applySearch = () => {
    commitAreaLocationSearch()
    submitBrowseFilters()
    submitWorkerFilters()
  }

  const openFilters = () => {
    syncDraftFiltersFromSubmitted()
    syncWorkerDraftFromSubmitted()
    setIsFilterOpen(true)
  }

  const activeFilterCount = buildWorkerActiveFilterTags({
    submittedWorkerSearchText,
    submittedVerifiedOnly,
    submittedRadiusMiles,
    verifiedLabel: t.verifiedOnly,
    distanceLabel: workersDistanceLabel(submittedRadiusMiles, t),
  }).length

  return (
    <>
      {/* The bar picks its layout by its own width: one field and Filters
          under 44rem, two rows to 58rem, then one row. */}
      <Box w="full" containerType="inline-size">
        <Card
          css={{ '@container (width >= 44rem)': { display: 'none' } }}
          w="full"
          maxW="full"
          p={2}
          borderRadius={stuck ? 0 : 'lg'}
          // e3 carries its own ring; the border returns when it sits flush.
          borderColor={stuck ? 'border.default' : 'transparent'}
          boxShadow={stuck ? 'none' : 'e3'}
          transitionProperty="border-radius, box-shadow"
          transitionDuration={sdlMotion.duration.moderate}
        >
          <Box
            as="form"
            onSubmit={(e) => {
              e.preventDefault()
              commitAreaLocationSearch()
              submitBrowseFilters()
            }}
          >
            <HStack gap={2} align="center">
              <Box flex={1} minW={0}>
                <WorkersAreaInput />
              </Box>
              <Button
                type="button"
                variant={activeFilterCount > 0 ? 'primary' : 'secondary'}
                flexShrink={0}
                aria-label={
                  activeFilterCount > 0
                    ? formatMessage(t.openFiltersWithCount, {
                        count: activeFilterCount,
                      })
                    : t.openFilters
                }
                onClick={openFilters}
              >
                <LuSlidersHorizontal size={18} strokeWidth={2} aria-hidden />
                {t.filters}
              </Button>
            </HStack>
          </Box>
        </Card>

        <Card
          display="none"
          css={{ '@container (width >= 44rem)': { display: 'block' } }}
          w="full"
          maxW="full"
          p={3}
          borderRadius={stuck ? 0 : 'lg'}
          // e3 carries its own ring; the border returns when it sits flush.
          borderColor={stuck ? 'border.default' : 'transparent'}
          boxShadow={stuck ? 'none' : 'e3'}
          transitionProperty="border-radius, box-shadow"
          transitionDuration={sdlMotion.duration.moderate}
        >
          <Box
            as="form"
            onSubmit={(e) => {
              e.preventDefault()
              applySearch()
            }}
          >
            {/* Two rows: the fields, then the rest. In one row the two groups
              step aside (`contents`) and every control shares the line. */}
            <HStack
              gap={3}
              align="center"
              flexWrap="wrap"
              css={{ '@container (width >= 58rem)': { flexWrap: 'nowrap' } }}
            >
              <HStack
                gap={3}
                flex="1 1 100%"
                minW={0}
                css={{ '@container (width >= 58rem)': { display: 'contents' } }}
              >
                <Box flex="1 1 180px" minW={0}>
                  <WorkersAreaInput />
                </Box>
                <Box flex="1 1 180px" minW={0}>
                  <WorkersSkillsInput />
                </Box>
              </HStack>
              <HStack
                gap={3}
                flex="1 1 100%"
                minW={0}
                css={{ '@container (width >= 58rem)': { display: 'contents' } }}
              >
                <WorkersDistanceControl layout="inline" />
                <WorkersVerifiedToggle />
                <Button
                  type="submit"
                  variant={hasChanges ? 'primary' : 'secondary'}
                  flexShrink={0}
                >
                  {t.search}
                </Button>
              </HStack>
            </HStack>
          </Box>
        </Card>
      </Box>

      <WorkersFiltersDrawer />
    </>
  )
}
