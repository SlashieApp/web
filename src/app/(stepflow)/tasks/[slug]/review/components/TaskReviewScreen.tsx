'use client'

import { Skeleton, Stack } from '@chakra-ui/react'
import { OrderStatus } from '@codegen/schema'

import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import taskBag from '@/app/(task)/tasks/[slug]/i11n.json'
import { reviewCanEdit } from '@/content/reviews/reviewModel'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { Button, Link, StepFlowHeader, StepFlowLayout } from '@ui'

import { reviewedFirstName } from '../helpers/reviewedFirstName'
import { useReviewedOrder } from '../helpers/useReviewedOrder'
import bag from '../i11n.json'
import { getReviewView } from '../views/getReviewView'
import { TaskReviewForm } from './TaskReviewForm'
import { PostedReview } from './ui/PostedReview'
import { TaskReviewNotice } from './ui/TaskReviewNotice'

/**
 * The review page: one situation from `getReviewView` (see views/README.md),
 * drawn here. Every refusal is a card that says why.
 */
export function TaskReviewScreen({
  orderIdFromLink,
}: {
  /** The booking the link is about (`?orderId=`). */
  orderIdFromLink?: string
}) {
  const t = useI11n(bag)
  const detail = useI11n(taskBag)
  const {
    taskId: routeTaskId,
    task,
    error,
    pending,
    permissions,
    statusReady,
    viewerLoadFailed,
    isAuthenticated,
    refetch,
  } = useTaskDetail()
  const { order, reviewsOpen, review } = useReviewedOrder(orderIdFromLink)
  const existing = review.viewerReview
  // The task, or who is looking at it, did not load (FE-746).
  const taskFailed = viewerLoadFailed || (!task && Boolean(error))

  const view = getReviewView({
    // `pending` covers the authenticated refetch. A public `task(id)` miss
    // (typical for COMPLETED) must not fall through to a refusal while that
    // refetch is still in flight, and must not spin once it settles empty.
    loading:
      !viewerLoadFailed &&
      (pending ||
        (Boolean(task) && !statusReady) ||
        (reviewsOpen && review.loading)),
    isAuthenticated,
    loadFailed: taskFailed || review.failed,
    isParty: permissions.isOwner || Boolean(order),
    review: !existing
      ? 'none'
      : reviewCanEdit(existing)
        ? 'editable'
        : 'locked',
    frozenBy: permissions.isSuspended
      ? 'task'
      : order?.counterpartySuspension
        ? 'counterparty'
        : null,
    isCancelled:
      permissions.isCancelled || order?.status === OrderStatus.Cancelled,
    reviewsOpen,
    canSubmit: review.canSubmit,
  })

  const taskId = task?.id || routeTaskId
  const taskHref = `/tasks/${taskId}`

  switch (view) {
    case 'loading':
      return (
        <StepFlowLayout
          header={
            <StepFlowHeader
              title={t.title}
              exitHref={taskHref}
              closeLabel={t.closeLabel}
            />
          }
          title={t.loading}
          actions={{
            showBack: false,
            isFinal: true,
            continueLabel: t.submit,
            continueWaiting: true,
            continueLoading: true,
          }}
        >
          {/* The shape of what is coming, in place of the word "Loading" said
              twice (motion group D): the stars, then a line. */}
          <Stack gap={3} aria-hidden data-review-loading="">
            <Skeleton h="48px" w="full" borderRadius="md" />
            <Skeleton h="20px" w="60%" borderRadius="md" />
          </Stack>
        </StepFlowLayout>
      )

    case 'guest': {
      const back = `${taskHref}/review${orderIdFromLink ? `?orderId=${encodeURIComponent(orderIdFromLink)}` : ''}`
      return (
        <TaskReviewNotice
          title={t.gate.guestTitle}
          body={t.gate.guestBody}
          backHref={taskHref}
          action={
            <Button asChild w="full" size="form">
              <Link
                href={`/login?next=${encodeURIComponent(back)}`}
                _hover={{ textDecoration: 'none' }}
              >
                {t.gate.logIn}
              </Link>
            </Button>
          }
        />
      )
    }

    case 'loadFailed':
      return (
        <TaskReviewNotice
          title={t.gate.loadFailedTitle}
          body={t.gate.loadFailedBody}
          backHref={taskHref}
          action={
            <Button
              type="button"
              w="full"
              size="form"
              onClick={() => (taskFailed ? refetch() : void review.refetch())}
            >
              {t.gate.retry}
            </Button>
          }
        />
      )

    case 'notParty':
      return (
        <TaskReviewNotice
          title={t.gate.notPartyTitle}
          body={t.gate.notPartyBody}
          backHref={taskHref}
        />
      )

    case 'locked':
      return (
        <TaskReviewNotice
          title={t.locked.title}
          body={t.locked.body}
          backHref={taskHref}
        >
          {existing ? <PostedReview review={existing} /> : null}
        </TaskReviewNotice>
      )

    // Frozen by a suspension (BE-108): the API refuses reviews and edits until
    // it is lifted, so say why instead of the form (as the Expo app does).
    case 'taskSuspended':
      return (
        <TaskReviewNotice
          title={detail.serverErrors.TASK_SUSPENDED}
          backHref={taskHref}
        />
      )

    case 'counterpartySuspended':
      return (
        <TaskReviewNotice
          title={detail.serverErrors.COUNTERPARTY_SUSPENDED}
          backHref={taskHref}
        />
      )

    case 'cancelled':
      return (
        <TaskReviewNotice
          title={t.gate.cancelledTitle}
          body={t.gate.cancelledBody}
          backHref={taskHref}
        />
      )

    case 'notFinished':
      return (
        <TaskReviewNotice
          title={t.gate.notFinishedTitle}
          body={t.gate.notFinishedBody}
          backHref={taskHref}
        />
      )

    case 'cannotReview':
      return (
        <TaskReviewNotice
          title={t.gate.cannotReviewTitle}
          body={t.gate.cannotReviewBody}
          backHref={taskHref}
        />
      )

    case 'editReview':
    case 'newReview': {
      // Reviews are open, so there is a booking (`canReviewOrder`).
      if (!task || !order) return null
      const name = reviewedFirstName(task, order, permissions.isOwner)
      return (
        <TaskReviewForm
          key={existing?.id ?? 'new'}
          taskId={task.id}
          orderId={order.id}
          heading={
            name
              ? formatMessage(
                  permissions.isOwner ? t.heading.worker : t.heading.customer,
                  { name },
                )
              : t.heading.job
          }
          jobTitle={task.title?.trim() || detail.fallbackTask}
          sent={existing}
        />
      )
    }
  }
}
