'use client'

import { Box, Portal, Stack, VisuallyHidden } from '@chakra-ui/react'
import { Button } from '@ui'
import { motion } from 'motion/react'
import { useCallback, useRef } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import { LIST_ENTER, listEnterDelay } from '@/app/(task)/helpers/listEnter'
import { taskHandoffFor } from '@/app/(task)/helpers/taskCardHandoff'
import { useTaskCardWords } from '@/app/(task)/helpers/taskCardWords/useTaskCardWords'
import { toBrowseTaskCard } from '@/app/(task)/helpers/toBrowseTaskCard'
import { useOpenTaskDetailFromBrowse } from '@/app/(task)/helpers/useOpenTaskDetailFromBrowse'
import { captureSearchCardImpression } from '@/app/(task)/search/components/analytics/searchCardImpression'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { SHORT_MQ } from '@/theme/breakpoints'
import { usePlaceMemory } from '@/utils/usePlaceMemory'
import { useTaskBrowseData } from '../../../context/TaskBrowseProvider'
import { formatTasksListTitle } from '../../../search/helpers/searchResultsListTitle'
import searchBag from '../../../search/i11n.json'
import { LoadFailedNotice } from '../../ui/LoadFailedNotice'
import { RefreshingBar } from '../../ui/RefreshingBar'
import { TaskCard } from '../../ui/TaskCard'
import { TaskEmptyState } from '../../ui/TaskEmptyState'

import bag from '../../i11n.json'

/** The results fade out over the 24 at the top of their window and the 72 at its foot. */
const LIST_FADE =
  'linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 1) 24px, rgba(0, 0, 0, 1) calc(100% - 72px), rgba(0, 0, 0, 0) 100%)'

const listWindowCss = { maskImage: LIST_FADE, WebkitMaskImage: LIST_FADE }

const hiddenScrollbarCss = {
  msOverflowStyle: 'none',
  '&::-webkit-scrollbar': { display: 'none' },
} as const

/**
 * The phone's sheet in a short window (a phone on its side): the search and the
 * filters leave the results less than one card, so the list stops scrolling on
 * its own. It is as tall as its results and the sheet scrolls it all as one.
 * Only CSS changes: turning the phone keeps the field, its text and the focus.
 */
const SHORT_SHEET = `@media ${SHORT_MQ}`
const withSheet = {
  window: {
    ...listWindowCss,
    [SHORT_SHEET]: {
      flex: '0 0 auto',
      h: 'auto',
      maxH: 'none',
      overflow: 'visible',
      maskImage: 'none',
      WebkitMaskImage: 'none',
    },
  },
  scroller: {
    ...hiddenScrollbarCss,
    [SHORT_SHEET]: { h: 'auto', maxH: 'none', overflowY: 'visible' },
  },
}

/**
 * Says how many results there are each time a new set settles, for a screen
 * reader. In `body`, so it is heard with the list hidden (a phone) and with the
 * search sheet open over the page.
 */
function ResultsAnnouncer() {
  const t = useI11n(searchBag)
  const emptyCopy = useI11n(bag)
  const {
    filteredSorted,
    activeFilterTags,
    referenceLocation,
    hasMoreTasks,
    loading,
    isInitialTasksLoad,
    error,
  } = useTaskBrowseData()

  const count = filteredSorted.length
  let text = ''
  // Empty while loading, so the same count is said again for a new search.
  if (!loading && !isInitialTasksLoad && !error) {
    if (count > 0) {
      text = formatTasksListTitle(
        count,
        referenceLocation.label,
        t,
        hasMoreTasks,
      )
    } else if (activeFilterTags.length > 0) {
      text = emptyCopy.emptyTitle
    }
  }

  return (
    <Portal>
      <VisuallyHidden aria-live="polite" data-results-announcer="">
        {text}
      </VisuallyHidden>
    </Portal>
  )
}

/**
 * Search results, nearest first (FE-201). Desktop: the first tap highlights
 * the pin, the second opens the task, and each card shows its pin's price
 * (FE-703). In the mobile sheet (`onOpenTask`), tapping a card opens the task
 * straight away (FE-263).
 */
export function TaskList({
  header,
  onOpenTask,
  scrollsWithSheet = false,
}: {
  header?: React.ReactNode
  /** Mobile sheet: runs before a card opens its task (e.g. close the sheet). */
  onOpenTask?: () => void
  /** Mobile sheet: in a short window the sheet scrolls the list with its filters. */
  scrollsWithSheet?: boolean
}) {
  const t = useI11n(bag)
  const { openTaskDetail, taskDetailHref, captureDetailsLink } =
    useOpenTaskDetailFromBrowse()
  const {
    canShowBrowseEmptyState,
    filteredSorted,
    selectedTaskId,
    selectedTaskSelectionToken,
    setSelectedTaskId,
    referenceLocation,
    isInitialTasksLoad,
    isRefreshing,
    loading,
    error,
    retryTasks,
    hasMoreTasks,
    loadingMoreTasks,
    loadMoreTasks,
    resultsSearchKey,
  } = useTaskBrowseData()
  const viewerId = useUserStore((state) => state.user?.id)
  const words = useTaskCardWords()
  const sheetMode = Boolean(onOpenTask)
  const showError = Boolean(error) && !loading
  const cardRefs = useRef<Map<string, HTMLDivElement | null>>(new Map())
  const seenImpressionsRef = useRef(new Set<string>())
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const scrolledSearchRef = useRef(resultsSearchKey)
  // Results of a new search, filter or area start at the nearest task. Load
  // more keeps the place, and so does the map until they search its area.
  const onScrollerRef = useCallback(
    (node: HTMLDivElement | null) => {
      scrollRef.current = node
      if (!node || scrolledSearchRef.current === resultsSearchKey) return
      scrolledSearchRef.current = resultsSearchKey
      node.scrollTop = 0
    },
    [resultsSearchKey],
  )
  const placeRef = usePlaceMemory({
    ready: !isInitialTasksLoad,
    failed: showError && filteredSorted.length === 0,
  })
  // A pick brings its card into view once, not each time the list draws again.
  // The sheet opens at the picked card; the page's place is `placeRef`'s.
  const shownPickRef = useRef(sheetMode ? null : selectedTaskSelectionToken)

  const scrollTaskCardIntoView = useCallback(
    (taskId: string) => {
      if (!filteredSorted.some((t) => t.id === taskId)) return
      const scroller = scrollRef.current
      const el = cardRefs.current.get(taskId)
      if (!el || !scroller) return

      const firstCard = filteredSorted[0]
        ? cardRefs.current.get(filteredSorted[0].id)
        : null
      const gapPx = 12
      const slotHeight = firstCard?.offsetHeight ?? 0
      const positionTwoOffset = slotHeight > 0 ? slotHeight + gapPx : 140

      // The card's place in the scrolled content (FE-421). `offsetTop` is
      // measured against the card's own `position: relative` wrapper, so it
      // was always 0 and every pick scrolled the list to the top.
      const cardTop =
        el.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop
      const targetTop = Math.max(0, cardTop - positionTwoOffset)
      const reduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches
      scroller.scrollTo({
        top: targetTop,
        behavior: reduced ? 'auto' : 'smooth',
      })
    },
    [filteredSorted],
  )

  const handleActivateTask = (taskId: string) => {
    if (onOpenTask) {
      onOpenTask()
      openTaskDetail(taskId, 'list')
      return
    }
    if (selectedTaskId === taskId) {
      openTaskDetail(taskId, 'list')
      return
    }
    setSelectedTaskId(taskId)
    requestAnimationFrame(() => {
      scrollTaskCardIntoView(taskId)
    })
  }

  const listBody = (
    <>
      {filteredSorted.length > 0
        ? filteredSorted.map((task, index) => {
            const cardTask = toBrowseTaskCard(
              task,
              referenceLocation,
              viewerId,
              words,
            )
            // Reverse morph needs this card opaque in the same commit as
            // the back navigation. An enter fade would snapshot a ghost.
            const skipEnter = taskHandoffFor(task.id) !== null
            return (
              <Box
                key={task.id}
                position="relative"
                _hover={{ zIndex: 3 }}
                _focusWithin={{ zIndex: 3 }}
              >
                <motion.div
                  initial={skipEnter ? false : { opacity: 0, x: -18 }}
                  animate={{ opacity: 1, x: 0 }}
                  // 200ms, 60ms apart, none later than 200ms (motion group D:
                  // everyday motion stays under 300ms).
                  transition={{
                    duration: LIST_ENTER.seconds,
                    delay: listEnterDelay(index),
                    ease: LIST_ENTER.ease,
                  }}
                >
                  <Box
                    ref={(node: HTMLDivElement | null) => {
                      if (node) cardRefs.current.set(task.id, node)
                      else cardRefs.current.delete(task.id)
                      if (node && !seenImpressionsRef.current.has(task.id)) {
                        seenImpressionsRef.current.add(task.id)
                        captureSearchCardImpression(task.id, 'list')
                      }
                      if (
                        node &&
                        task.id === selectedTaskId &&
                        shownPickRef.current !== selectedTaskSelectionToken
                      ) {
                        shownPickRef.current = selectedTaskSelectionToken
                        requestAnimationFrame(() => {
                          scrollTaskCardIntoView(task.id)
                        })
                      }
                    }}
                  >
                    <TaskCard
                      task={cardTask}
                      detailsHref={taskDetailHref(task.id)}
                      // Same id as the browse map pin — not a zone marker.
                      isActive={selectedTaskId === task.id}
                      isExpanded={selectedTaskId === task.id}
                      showDetailsCta={!sheetMode && selectedTaskId === task.id}
                      // Beside the map on a laptop; the phone's sheet lies
                      // over it, and its carousel is right under the pins.
                      showPrice={!sheetMode}
                      navigateOnActivate={
                        sheetMode || selectedTaskId === task.id
                      }
                      activateAriaLabel={formatMessage(
                        sheetMode || selectedTaskId === task.id
                          ? t.viewTaskDetails
                          : t.selectOnMap,
                        { title: task.title },
                      )}
                      onOpenDetails={() => captureDetailsLink(task.id, 'list')}
                      onActivate={() => handleActivateTask(task.id)}
                    />
                  </Box>
                </motion.div>
              </Box>
            )
          })
        : null}
    </>
  )

  return (
    <Box
      flex={1}
      minH={0}
      h="full"
      maxH="full"
      w="full"
      position="relative"
      overflow="hidden"
      css={scrollsWithSheet ? withSheet.window : listWindowCss}
      pointerEvents="auto"
    >
      {/* New results loading: the old ones stay, a slim bar shows progress. */}
      {isRefreshing ? <RefreshingBar top={0} /> : null}
      {sheetMode ? null : <ResultsAnnouncer />}
      <Box
        ref={onScrollerRef}
        h="full"
        maxH="full"
        overflowY="auto"
        scrollbarWidth="none"
        css={scrollsWithSheet ? withSheet.scroller : hiddenScrollbarCss}
      >
        {/* The phone's sheet closes as a task opens: there is no way back to it. */}
        <Stack ref={sheetMode ? undefined : placeRef} gap={3} py={5} pb={10}>
          {header ? (
            // No count, no gap: the title draws nothing over an empty list.
            <Box px={0.5} _empty={{ display: 'none' }}>
              {header}
            </Box>
          ) : null}
          {isInitialTasksLoad ? (
            <Stack gap={3} aria-busy aria-label={t.loadingTasks}>
              {['a', 'b', 'c', 'd'].map((key) => (
                <TaskCard key={key} loading />
              ))}
            </Stack>
          ) : null}
          {showError ? (
            <LoadFailedNotice
              message={t.loadError}
              retryLabel={t.retry}
              onRetry={retryTasks}
            />
          ) : null}
          {canShowBrowseEmptyState && filteredSorted.length === 0 ? (
            <Box px={1}>
              <TaskEmptyState />
            </Box>
          ) : null}
          {listBody}
          {hasMoreTasks ? (
            <Button
              type="button"
              variant="secondary"
              alignSelf="center"
              loading={loadingMoreTasks}
              onClick={loadMoreTasks}
            >
              {t.loadMore}
            </Button>
          ) : null}
        </Stack>
      </Box>
    </Box>
  )
}
