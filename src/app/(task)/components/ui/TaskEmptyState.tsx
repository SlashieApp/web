'use client'

import { useI11n } from '@/i18n/useI11n'
import { useCreateTaskHref } from '@/utils/taskHandoff'
import { Button, Card, Link } from '@ui'

import { useTaskBrowseData } from '../../context/TaskBrowseProvider'
import bag from '../i11n.json'
import { BeFirstActions, EmptyArea, useIsWorker } from './EmptyArea'

/**
 * Empty-state card for the task browse experience. Two different things look
 * empty (FE-675): a search or filter that matches nothing, which can be
 * cleared, and no open tasks at all. Search covers everywhere, nearest first,
 * so with nothing typed or filtered it is always the second one: the card says
 * so and invites people to be first (FE-697). A worker, who can only wait for
 * a task, reads that it will show here.
 * Initial load uses {@link TaskCard} with `loading` in the list and carousel.
 */
export function TaskEmptyState() {
  const t = useI11n(bag)
  const { activeFilterTags, clearAllBrowseFilters } = useTaskBrowseData()
  const createTaskHref = useCreateTaskHref()
  const isWorker = useIsWorker()

  return (
    <Card
      w="full"
      mx="auto"
      maxW="full"
      p={{ base: 6, md: 7 }}
      borderWidth={0}
      boxShadow="e3"
      pointerEvents="auto"
    >
      {activeFilterTags.length > 0 ? (
        <EmptyArea title={t.emptyTitle} body={t.emptyDescription}>
          <Button
            type="button"
            variant="secondary"
            onClick={clearAllBrowseFilters}
          >
            {t.clearFilters}
          </Button>
        </EmptyArea>
      ) : isWorker ? (
        <EmptyArea
          art="first-task"
          title={t.noTasksTitle}
          body={t.noTasksDescription}
        >
          <Button asChild variant="secondary">
            <Link href={createTaskHref} _hover={{ textDecoration: 'none' }}>
              {t.postTask}
            </Link>
          </Button>
        </EmptyArea>
      ) : (
        <EmptyArea
          art="first-task"
          title={t.beFirstTitle}
          body={t.beFirstDescription}
        >
          <BeFirstActions />
        </EmptyArea>
      )}
    </Card>
  )
}
