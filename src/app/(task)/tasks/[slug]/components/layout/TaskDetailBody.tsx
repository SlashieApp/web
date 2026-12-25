'use client'

import { useI11n } from '@/i18n/useI11n'
import { APP_HOME } from '@/utils/appRoutes'
import { usePlaceMemory } from '@/utils/usePlaceMemory'
import { Button, Link, StatusCard } from '@ui'

import { useTaskDetail } from '../../context/TaskDetailProvider'
import bag from '../../i11n.json'
import { TaskNotFoundCard } from '../ui/TaskNotFoundCard'
import { TaskDetailView } from './TaskDetailView'

/**
 * Whether the page is the "couldn't load" card. A row's title and price (the
 * seed) do not hide a failed load: with no task the page would read "not
 * found".
 */
function useTaskLoadFailed() {
  const { task, error, viewerLoadFailed } = useTaskDetail()
  return Boolean(error && !task) || viewerLoadFailed
}

/**
 * The task opens at the top, and comes back to where it was after a Back (from
 * a worker's profile, say), once the quotes are in.
 */
function TaskDetailPlace() {
  const { pending, viewerLoading } = useTaskDetail()
  const failed = useTaskLoadFailed()
  const ref = usePlaceMemory({ ready: !pending && !viewerLoading, failed })
  return <span hidden ref={ref} />
}

/**
 * Task detail screen under a `TaskDetailProvider`: error, not-found, or the
 * responsive view. Shared by `/tasks/[slug]` and its owner preview.
 */
export function TaskDetailBody({ taskId }: { taskId: string }) {
  return (
    <>
      <TaskDetailPlace key={taskId} />
      <TaskDetailContent />
    </>
  )
}

function TaskDetailContent() {
  const t = useI11n(bag)
  const { task, pending, refetch } = useTaskDetail()
  const failed = useTaskLoadFailed()

  if (failed) {
    return (
      <StatusCard
        role="alert"
        title={t.error.heading}
        body={t.error.description}
        actions={
          <>
            <Button type="button" size="form" onClick={() => refetch()}>
              {t.error.retry}
            </Button>
            <Button asChild variant="secondary" size="form">
              <Link href={APP_HOME} _hover={{ textDecoration: 'none' }}>
                {t.error.browse}
              </Link>
            </Button>
          </>
        }
      />
    )
  }

  if (!pending && !task) {
    return (
      <TaskNotFoundCard
        eyebrow={t.notFound.eyebrow}
        heading={t.notFound.title}
        description={t.notFound.description}
        browseLabel={t.notFound.browse}
      />
    )
  }

  return <TaskDetailView />
}
