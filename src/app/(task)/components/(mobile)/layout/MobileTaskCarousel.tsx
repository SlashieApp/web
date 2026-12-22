'use client'

import { Box } from '@chakra-ui/react'
import { motion } from 'motion/react'
import { useMemo, useRef } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import { LIST_ENTER } from '@/app/(task)/helpers/listEnter'
import { useTaskCardWords } from '@/app/(task)/helpers/taskCardWords/useTaskCardWords'
import { toBrowseTaskCard } from '@/app/(task)/helpers/toBrowseTaskCard'
import { useOpenTaskDetailFromBrowse } from '@/app/(task)/helpers/useOpenTaskDetailFromBrowse'
import { captureSearchCardImpression } from '@/app/(task)/search/components/analytics/searchCardImpression'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { PAGE_GUTTER_X } from '@/theme/pageContainer'
import { MobileCarousel } from '@ui'

import { useTaskBrowseData } from '../../../context/TaskBrowseProvider'
import bag from '../../i11n.json'
import { LoadFailedNotice } from '../../ui/LoadFailedNotice'
import { TaskCard } from '../../ui/TaskCard'
import { TaskEmptyState } from '../../ui/TaskEmptyState'

/**
 * Mobile bottom strip for task mode: center-snapping cards over the map
 * (mechanics live in the shared `MobileCarousel`). Swiping highlights the
 * matching pin; tapping the centered card opens the task.
 */
export function MobileTaskCarousel() {
  const t = useI11n(bag)
  const { openTaskDetail, taskDetailHref } = useOpenTaskDetailFromBrowse()
  const {
    filteredSorted,
    canShowBrowseEmptyState,
    selectedTaskId,
    setSelectedTaskId,
    referenceLocation,
    isInitialTasksLoad,
    error,
    loading,
    retryTasks,
  } = useTaskBrowseData()
  const viewerId = useUserStore((state) => state.user?.id)
  const words = useTaskCardWords()
  const seenImpressionsRef = useRef(new Set<string>())

  const tasks = useMemo(
    () =>
      filteredSorted.map((task) =>
        toBrowseTaskCard(task, referenceLocation, viewerId, words),
      ),
    [filteredSorted, referenceLocation, viewerId, words],
  )

  if (isInitialTasksLoad) {
    return (
      <Box
        px={{ base: PAGE_GUTTER_X.base, md: PAGE_GUTTER_X.md }}
        overflow="hidden"
        aria-busy
        aria-label={t.loadingTasks}
      >
        <Box
          w={{ base: 'full', md: 'calc(100% - 52px)' }}
          maxW="600px"
          mx="auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            // The shared 200ms on the decelerate curve (motion group D).
            transition={{ duration: LIST_ENTER.seconds, ease: LIST_ENTER.ease }}
          >
            <TaskCard loading />
          </motion.div>
        </Box>
      </Box>
    )
  }

  if (tasks.length === 0) {
    const failed = Boolean(error) && !loading
    if (!failed && !canShowBrowseEmptyState) return null
    return (
      <Box px={{ base: PAGE_GUTTER_X.base, md: PAGE_GUTTER_X.md }}>
        {failed ? (
          <LoadFailedNotice
            message={t.loadError}
            retryLabel={t.retry}
            onRetry={retryTasks}
            boxShadow="e3"
          />
        ) : (
          <TaskEmptyState />
        )}
      </Box>
    )
  }

  return (
    <MobileCarousel
      items={tasks}
      selectedId={selectedTaskId}
      onSnapSelect={setSelectedTaskId}
      onActivateCentered={(taskId) => openTaskDetail(taskId, 'carousel')}
    >
      {(task, state) => (
        <Box
          ref={(node: HTMLDivElement | null) => {
            if (!node || seenImpressionsRef.current.has(task.id)) return
            seenImpressionsRef.current.add(task.id)
            captureSearchCardImpression(task.id, 'carousel')
          }}
        >
          <TaskCard
            activateMode="gesture"
            activateCursor={state.activateCursor}
            task={task}
            detailsHref={taskDetailHref(task.id)}
            isActive={state.isActive}
            showDetailsCta={false}
            navigateOnActivate={!state.isPeekAdjacent}
            activateAriaLabel={formatMessage(
              !state.isPeekAdjacent
                ? t.viewTaskDetails
                : state.peekDirection === 'next'
                  ? t.showNextTask
                  : t.showPreviousTask,
              { title: task.title },
            )}
            onActivate={state.activate}
          />
        </Box>
      )}
    </MobileCarousel>
  )
}
