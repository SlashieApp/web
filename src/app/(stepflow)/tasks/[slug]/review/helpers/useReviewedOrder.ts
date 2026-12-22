'use client'

import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { canReviewOrder } from '@/app/(task)/tasks/[slug]/helpers/reviewEligibility'
import { useOrderReviewState } from '@/app/(task)/tasks/[slug]/helpers/useOrderReviewState'

/**
 * The booking the page is about, and its reviews. A link names one
 * (`?orderId=`): it is used when that booking is theirs, since a task that was
 * reopened can have had two. Otherwise it is their current booking, whose
 * reviews the task already loads.
 */
export function useReviewedOrder(orderIdFromLink?: string) {
  const { task, me, myOrder, permissions, orderReview } = useTaskDetail()
  const linked = task?.orders.find((order) => order.id === orderIdFromLink)
  const order = linked ?? myOrder
  const isCurrent = order?.id === myOrder?.id
  const reviewsOpen = canReviewOrder({
    userId: me?.id,
    posterId: task?.poster?.id,
    order,
    taskCancelled: permissions.isCancelled,
  })
  const linkedReview = useOrderReviewState(
    order?.id ?? null,
    !isCurrent && reviewsOpen,
  )
  return { order, reviewsOpen, review: isCurrent ? orderReview : linkedReview }
}
