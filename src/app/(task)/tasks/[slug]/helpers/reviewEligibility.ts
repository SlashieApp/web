import { isOrderCompletedStatus } from './taskDetailCompleted'

/**
 * Who may open `/tasks/[id]/review`.
 *
 * The API allows either party on an order whose reviews are open
 * (`customerUserId` or `workerUserId`). The task poster is the customer
 * when those ids match; a missing poster still counts when the order
 * names them as the customer.
 *
 * Reviews open when the worker marks their invoice paid, which completes the
 * booking, or when the customer disputes it, whichever comes first
 * (`Order.reviewsOpenedAt`, BE-155). They stay open if that booking is then
 * cancelled. A booking completed before invoices has no such date: its
 * `COMPLETED` status counts. Anything else stays locked.
 */
/** Reviews are open on the order (see `canReviewOrder`). */
export function orderReviewsOpen(
  order: { status: string; reviewsOpenedAt?: unknown } | null | undefined,
): boolean {
  if (!order) return false
  return Boolean(order.reviewsOpenedAt) || isOrderCompletedStatus(order.status)
}

export function canReviewOrder(input: {
  userId: string | null | undefined
  posterId?: string | null
  order: {
    status: string
    reviewsOpenedAt?: unknown
    customerUserId?: string | null
    workerUserId?: string | null
  } | null
  taskCancelled: boolean
}): boolean {
  const userId = input.userId
  const order = input.order
  if (!userId || input.taskCancelled || !order) return false
  if (!orderReviewsOpen(order)) return false
  return (
    order.customerUserId === userId ||
    order.workerUserId === userId ||
    input.posterId === userId
  )
}
