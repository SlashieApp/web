import {
  OrderRequestKind,
  OrderStatus,
  QuoteStatus,
  TaskBookingStatus,
} from '@codegen/schema'

import type { TaskDetailViewName } from './types'

export type TaskDetailViewTask = {
  status: string
  /**
   * `Task.bookingStatus` (BE-113): where the booking stands, the same for
   * every viewer; it never says who is booked.
   */
  bookingStatus: string
  posterId: string | null
  /**
   * `Task.quotes`: latest quote per worker (EXPIRED / WITHDRAWN omitted).
   * `workerUserId` is null on other workers' quotes for non-owners (BE-105).
   */
  quotes: readonly { workerUserId?: string | null; status: string }[]
}

export type TaskDetailViewOrder = {
  status: string
  workerUserId: string
  bookedStart: unknown
  /**
   * The worker's invoice (FE-641): sent once it exists, paid once `paidAt`
   * is set, disputed while `dispute` is.
   */
  invoice?: { paidAt?: unknown; dispute?: unknown } | null
  /** `Order.onTheWay` (FE-718): the worker said so, and it isn't over yet. */
  onTheWay?: unknown
  pendingRequest?: { kind: string; requestedByUserId: string } | null
}

/** Null for a signed-out guest. */
export type TaskDetailViewer = {
  userId: string
  hasWorkerProfile: boolean
  /**
   * `permissions.canMarkOnTheWay` (FE-718): the booked worker may say they
   * have set off now. My tasks leaves it out: it asks for nothing there.
   */
  canMarkOnTheWay?: boolean
} | null

type Party = 'owner' | 'worker'

function bookingView(
  party: Party,
  order: TaskDetailViewOrder,
  viewer: NonNullable<TaskDetailViewer>,
  now: Date,
): TaskDetailViewName {
  const request = order.pendingRequest

  // A paid invoice is the only thing that completes a booking (BE-155).
  if (order.status === OrderStatus.Completed) return `${party}.completed`
  if (order.status === OrderStatus.Cancelled) {
    return `${party}.bookingCancelled`
  }

  // A request waits on one side. A cancellation can be asked for after the
  // booked start too: it is how a job that did not happen is closed.
  if (request) {
    const byMe = request.requestedByUserId === viewer.userId
    if (request.kind === OrderRequestKind.Reschedule) {
      return byMe
        ? `${party}.booked.rescheduleByMe`
        : `${party}.booked.rescheduleByThem`
    }
    return byMe ? `${party}.booked.cancelByMe` : `${party}.booked.cancelByThem`
  }

  // The worker's invoice, sent and not yet marked paid. A dispute is the
  // customer's mark on it: no status of its own.
  if (order.invoice && !order.invoice.paidAt) {
    return order.invoice.dispute
      ? `${party}.booked.invoiceDisputed`
      : `${party}.booked.invoiceSent`
  }

  // Done, Failed and "conflict" are retired: an order still stored in
  // CONFLICT reads like any booking past its start, waiting for an invoice.
  const start = new Date(String(order.bookedStart)).getTime()
  if (Number.isFinite(start) && start <= now.getTime()) {
    return `${party}.booked.ready`
  }
  // On the day, "I’m on my way" is what the worker does next (FE-718). From
  // the start of the job it is their invoice, whether they said it or not.
  if (party === 'worker') {
    if (order.onTheWay) return 'worker.booked.onTheWay'
    if (viewer.canMarkOnTheWay) return 'worker.booked.setOff'
  }
  return `${party}.booked.beforeStart`
}

/**
 * A booked task, for anyone who isn't on the booking. A worker whose quote
 * is still PENDING (it stays PENDING while someone else is booked, BE-113)
 * gets the status as "Booked by someone else", "Task completed" or, once the
 * booking ended and the owner hasn't reopened the task (`bookingStatus`
 * NONE on an AWARDED task, BE-116), "Booking cancelled"; everyone else gets
 * the plain one. All read `Task.bookingStatus`, never who.
 */
function bookedView(
  bookingStatus: string,
  hasPendingQuote: boolean,
): TaskDetailViewName {
  if (bookingStatus === TaskBookingStatus.Completed) {
    return hasPendingQuote ? 'worker.completedByOther' : 'visitor.completed'
  }
  if (!hasPendingQuote) return 'visitor.awarded'
  if (bookingStatus === TaskBookingStatus.Booked) return 'worker.bookedByOther'
  return bookingStatus === TaskBookingStatus.None
    ? 'worker.otherBookingEnded'
    : 'visitor.awarded'
}

/**
 * The one place that decides what this viewer sees. `task` is null until
 * the viewer-scoped task (and its order) has loaded.
 *
 * Only a worker's own quote can change their view, and only while it is
 * PENDING or (on an open task) CLOSED. A WITHDRAWN quote, or a status this
 * build doesn't know, reads like no quote: they can quote again while the
 * task is open and see the plain booked summary once it isn't.
 */
export function getTaskDetailView(
  task: TaskDetailViewTask | null,
  order: TaskDetailViewOrder | null,
  viewer: TaskDetailViewer,
  now: Date = new Date(),
): TaskDetailViewName {
  if (!task) return 'loading'

  const status = task.status.toUpperCase()
  const isOwner = Boolean(viewer && viewer.userId === task.posterId)

  if (status === 'CANCELLED') {
    return isOwner ? 'owner.cancelled' : 'visitor.cancelled'
  }

  if (viewer && order) {
    if (isOwner) return bookingView('owner', order, viewer, now)
    if (order.workerUserId === viewer.userId) {
      return bookingView('worker', order, viewer, now)
    }
  }

  if (isOwner) {
    if (status === 'AWARDED') return bookedView(task.bookingStatus, false)
    const live = task.quotes.filter((q) => q.status === QuoteStatus.Pending)
    return live.length > 0 ? 'owner.open.quotes' : 'owner.open.noQuotes'
  }

  // The API sends a non-owner their own quote only, once the task isn't open.
  const myQuote = viewer
    ? task.quotes.find((q) => q.workerUserId === viewer.userId)
    : undefined

  if (status === 'AWARDED') {
    return bookedView(
      task.bookingStatus,
      myQuote?.status === QuoteStatus.Pending,
    )
  }

  // OPEN (DRAFT reads as OPEN for its owner).
  if (!viewer) return 'guest.open'
  if (!viewer.hasWorkerProfile) return 'customer.open'
  if (myQuote?.status === QuoteStatus.Pending) return 'worker.open.quoted'
  if (myQuote?.status === QuoteStatus.Closed) return 'worker.open.closed'
  return 'worker.open.notQuoted'
}

/** Live (PENDING) quotes: what headlines count. */
export function liveQuoteCount(quotes: readonly { status: string }[]): number {
  return quotes.filter((q) => q.status === QuoteStatus.Pending).length
}
