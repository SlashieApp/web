'use client'

import {
  Box,
  HStack,
  Heading,
  SimpleGrid,
  type SimpleGridProps,
  Skeleton,
  Stack,
  VisuallyHidden,
} from '@chakra-ui/react'

import {
  BeFirstActions,
  EmptyArea,
  useIsWorker,
} from '@/app/(task)/components/ui/EmptyArea'
import { LoadFailedNotice } from '@/app/(task)/components/ui/LoadFailedNotice'
import { RefreshingBar } from '@/app/(task)/components/ui/RefreshingBar'
import { useTaskBrowseData } from '@/app/(task)/context/TaskBrowseProvider'
import { browseNearPlaceLabel } from '@/app/(task)/search/helpers/searchResultsListTitle'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlStaggerChildrenCss } from '@/theme/styles'
import { usePlaceMemory } from '@/utils/usePlaceMemory'
import { Button } from '@ui'

import { workerTitleLabel } from '@/app/(stepflow)/worker/setup/helpers/workerSetupCategories'
import setupBag from '@/app/(stepflow)/worker/setup/i11n.json'
import { publicProfilePath } from '@/app/helpers/publicProfilePath'
import { useWorkerSearch } from '../../context/WorkerSearchProvider'
import {
  buildWorkerActiveFilterTags,
  formatWorkersListTitle,
  workerAvatarUrl,
  workerDisplayName,
  workerDistanceLabel,
  workerExperienceShortLabel,
  workerRatingLabel,
  workerServiceAreaLabel,
  workerSubtitle,
  workerWorkPhoto,
  workersCoverAreaLabel,
  workersDistanceLabel,
} from '../../helpers/workerSearchHelpers'
import bag from '../../i11n.json'

import { WORK_PHOTO_ATTR, WorkerSearchCard } from '../ui/WorkerSearchCard'

/**
 * One card per row on a phone, as tall as what it says. In columns the cards
 * of a row are as tall as the tallest one, and a card with a photo of their
 * work takes two rows: the cards stay nearest first, with no holes between.
 */
const GRID: SimpleGridProps = {
  columns: 1,
  gap: { base: 3, md: 4 },
}

/**
 * Columns follow the results' own width, not the window's: two from 35rem, and
 * three from 56rem, which a 1024 window still has (a card needs 266px).
 */
const GRID_COLUMNS = {
  '@container (width >= 35rem)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
  '@container (width >= 56rem)': {
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  },
}

const TWO_ROWS_WITH_PHOTO = {
  [`&:has([${WORK_PHOTO_ATTR}])`]: { gridRow: 'span 2' },
}

function useNoWorkersTitle(): string {
  const t = useI11n(bag)
  const { referenceLocation } = useTaskBrowseData()
  return formatMessage(t.noWorkersTitle, {
    area: browseNearPlaceLabel(referenceLocation.label, {
      nearYou: t.nearYou,
      thisArea: t.nearThisArea,
      defaultPlace: t.defaultPlace,
    }),
  })
}

/** Nobody covers the area yet: say so, and invite people to be first (FE-697). */
function NoWorkersYet() {
  const t = useI11n(bag)
  const isWorker = useIsWorker()
  const title = useNoWorkersTitle()

  return (
    <EmptyArea
      art="quotes"
      title={title}
      body={isWorker ? t.noWorkersDescriptionWorker : t.noWorkersDescription}
    >
      <BeFirstActions />
    </EmptyArea>
  )
}

/** What they chose matches nobody: name the area, and offer Clear filters. */
function NoWorkersMatch() {
  const t = useI11n(bag)
  const { referenceLocation } = useTaskBrowseData()
  const { clearWorkerFilters } = useWorkerSearch()

  return (
    <EmptyArea
      title={t.emptyTitle}
      body={formatMessage(t.emptyDescription, {
        area: workersCoverAreaLabel(referenceLocation.label, t),
      })}
    >
      <Button type="button" variant="secondary" onClick={clearWorkerFilters}>
        {t.clearFilters}
      </Button>
    </EmptyArea>
  )
}

function WorkersResultsTitle() {
  const t = useI11n(bag)
  const {
    referenceLocation,
    submittedRadiusMiles,
    syncDraftFiltersFromSubmitted,
  } = useTaskBrowseData()
  const {
    workers,
    submittedWorkerSearchText,
    submittedVerifiedOnly,
    setIsFilterOpen,
    syncWorkerDraftFromSubmitted,
  } = useWorkerSearch()

  const tags = buildWorkerActiveFilterTags({
    submittedWorkerSearchText,
    submittedVerifiedOnly,
    submittedRadiusMiles,
    verifiedLabel: t.verifiedOnly,
    distanceLabel: workersDistanceLabel(submittedRadiusMiles, t),
  })

  const openFilters = () => {
    syncDraftFiltersFromSubmitted()
    syncWorkerDraftFromSubmitted()
    setIsFilterOpen(true)
  }

  // With nobody listed there is no count: the message under it says why, and
  // a failed load is not "0 workers" (FE-697). The filters stay in reach.
  if (workers.length === 0 && tags.length === 0) return null

  return (
    <Stack gap={2}>
      {workers.length > 0 ? (
        <Heading
          as="h2"
          fontSize={{ base: 'lg', md: 'xl' }}
          letterSpacing={{ base: '-0.01em', md: '-0.015em' }}
          color="text.default"
        >
          {formatWorkersListTitle(workers.length, referenceLocation.label, t)}
        </Heading>
      ) : null}
      {tags.length > 0 ? (
        <HStack
          columnGap={1.5}
          // 8 between lines, so one tag's touch area stays off the next line's.
          rowGap={2}
          flexWrap="wrap"
          // The search bar shows its controls from the same width.
          css={{ '@container (width >= 44rem)': { display: 'none' } }}
        >
          {tags.map((tag) => (
            <Button
              key={`${tag.kind}-${tag.label}`}
              type="button"
              size="xs"
              variant="ghost"
              px={2.5}
              py={1}
              h="auto"
              minH={0}
              borderRadius="full"
              bg="action.primary"
              color="text.onGreen"
              fontSize="xs"
              fontWeight={500}
              boxShadow="none"
              _hover={{ bg: 'action.primaryHover', color: 'text.onGreen' }}
              onClick={openFilters}
            >
              {tag.label}
            </Button>
          ))}
        </HStack>
      ) : null}
    </Stack>
  )
}

/**
 * Says how many workers there are each time a new set settles, for a screen
 * reader. A failure is said by its own notice.
 */
function ResultsAnnouncer() {
  const t = useI11n(bag)
  const { workers, listState, isRefreshing } = useWorkerSearch()
  const { referenceLocation } = useTaskBrowseData()
  const noWorkersTitle = useNoWorkersTitle()

  // Empty while loading, so the same count is said again for a new search.
  let text = ''
  if (!isRefreshing) {
    if (listState === 'results') {
      text = formatWorkersListTitle(workers.length, referenceLocation.label, t)
    } else if (listState === 'noMatch') text = t.emptyTitle
    else if (listState === 'empty') text = noWorkersTitle
  }

  return <VisuallyHidden aria-live="polite">{text}</VisuallyHidden>
}

export function WorkersResultsGrid() {
  const { workers, listState, isRefreshing, retryWorkers } = useWorkerSearch()
  const { referenceLocation } = useTaskBrowseData()
  const t = useI11n(bag)
  const trades = useI11n(setupBag).trades
  const card = t.card
  const placeRef = usePlaceMemory({
    ready: listState !== 'loading',
    failed: listState === 'error',
  })

  return (
    <Stack
      gap={4}
      w="full"
      position="relative"
      containerType="inline-size"
      aria-busy={isRefreshing || undefined}
    >
      <span hidden ref={placeRef} />
      {isRefreshing ? <RefreshingBar top={-2} /> : null}
      <ResultsAnnouncer />
      {listState === 'loading' ? (
        <Skeleton h="28px" w="14rem" borderRadius="md" />
      ) : (
        <WorkersResultsTitle />
      )}

      {listState === 'loading' ? (
        <SimpleGrid {...GRID} css={GRID_COLUMNS}>
          {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
            <Skeleton key={key} h="206px" borderRadius="lg" />
          ))}
        </SimpleGrid>
      ) : listState === 'error' ? (
        <LoadFailedNotice
          message={t.loadError}
          retryLabel={t.retry}
          onRetry={retryWorkers}
          maxW="md"
        />
      ) : listState === 'empty' || listState === 'noMatch' ? (
        // The rest of the page is empty, so the message gets the room.
        <Box py={{ base: 8, md: 14 }}>
          {listState === 'empty' ? <NoWorkersYet /> : <NoWorkersMatch />}
        </Box>
      ) : (
        // The worker cards arrive one after another (motion group D), once.
        <SimpleGrid
          {...GRID}
          as="ul"
          listStyleType="none"
          css={[GRID_COLUMNS, sdlStaggerChildrenCss]}
        >
          {workers.map((worker) => (
            <Box as="li" key={worker.id} minW={0} css={TWO_ROWS_WITH_PHOTO}>
              <WorkerSearchCard
                workerId={worker.id}
                name={workerDisplayName(worker, card.nameFallback)}
                avatarUrl={workerAvatarUrl(worker)}
                verified={Boolean(worker.isVerified)}
                title={workerTitleLabel(worker.title, trades)}
                pro={Boolean(worker.hasPro)}
                subtitle={workerSubtitle(worker, card.subtitleFallback)}
                ratingLabel={workerRatingLabel(worker)}
                distanceLabel={workerDistanceLabel(
                  worker,
                  referenceLocation,
                  card,
                )}
                experienceLabel={workerExperienceShortLabel(worker, card)}
                serviceAreaLabel={workerServiceAreaLabel(
                  worker,
                  card.areaWithRadius,
                )}
                skills={worker.skills ?? []}
                workPhotoUrl={workerWorkPhoto(worker)}
                profileHref={publicProfilePath(worker.user.id)}
              />
            </Box>
          ))}
        </SimpleGrid>
      )}
    </Stack>
  )
}
