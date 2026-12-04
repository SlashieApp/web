import {
  OrderRequestKind,
  OrderStatus,
  TaskDateTimeType,
  type TaskQuery,
} from '@codegen/schema'

import { formatPounds } from '@/utils/dashboardHelpers'
import type { TaskDatetimeLike } from '@/utils/taskJobSchedule'

/** Detail-page order shape (client-fetched via Task.gql). */
export type OrderItem = NonNullable<TaskQuery['task']>['orders'][number]

export function orderAgreedPricePence(order: OrderItem): number {
  const amount = order.agreedPrice?.amount
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 0
  return Math.round(amount * 100)
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/**
 * The booked start (from the accepted or rescheduled slot) as an exact
 * schedule in local time, so the shared schedule helpers (chips, labels,
 * countdowns) read the booking, not the poster's original preference.
 */
export function orderBookedDatetime(
  order: Pick<OrderItem, 'bookedStart'>,
): TaskDatetimeLike | null {
  const start = new Date(String(order.bookedStart))
  if (Number.isNaN(start.getTime())) return null
  return {
    date: `${start.getFullYear()}-${pad2(start.getMonth() + 1)}-${pad2(start.getDate())}`,
    time: `${pad2(start.getHours())}:${pad2(start.getMinutes())}`,
    type: TaskDateTimeType.Exact,
  }
}

export function isOrderClosed(status: OrderStatus | string): boolean {
  return status === OrderStatus.Completed || status === OrderStatus.Cancelled
}

/**
 * Booked and still on: the job is happening (a reschedule or cancellation
 * request may be waiting). The terminal statuses are not live, and nor is the
 * retired CONFLICT, which callers that mean "still open" name themselves.
 */
export function isOrderLive(status: OrderStatus | string): boolean {
  return (
    status === OrderStatus.Active ||
    status === OrderStatus.Rescheduling ||
    status === OrderStatus.CancelRequested
  )
}

function createdMs(order: { createdAt?: unknown }): number {
  const ms = Date.parse(String(order.createdAt ?? ''))
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms
}

/** The newest by `createdAt`; on a tie, the first (the API sends newest first). */
function newestOrder<O extends { createdAt?: unknown }>(
  orders: readonly O[],
): O | null {
  return orders.reduce<O | null>(
    (newest, order) =>
      !newest || createdMs(order) > createdMs(newest) ? order : newest,
    null,
  )
}

/**
 * The viewer's current booking on a task, from the orders the API sends them
 * (`Task.orders`, or their `me.orders` for that task). A reopened task
 * (BE-108) keeps its old, cancelled booking, so: a live one (not COMPLETED
 * or CANCELLED; CONFLICT counts) wins, else the newest by `createdAt`. An
 * OPEN or DRAFT task has none, so a reopened task never shows its old
 * booking. The same rule as the Expo app's `currentOrder`.
 */
export function currentTaskOrder<
  O extends { status: OrderStatus | string; createdAt?: unknown },
>(orders: readonly O[], taskStatus: string | null | undefined): O | null {
  const live = orders.filter((order) => !isOrderClosed(order.status))
  if (live.length > 0) return newestOrder(live)
  const status = (taskStatus ?? '').trim().toUpperCase()
  if (status === 'OPEN' || status === 'DRAFT') return null
  return newestOrder(orders)
}

export const TASK_ORDER_SECTION_ID = 'task-order'

/** Deep link to the inline order block on task detail. */
export function taskOrderSectionHref(taskId: string): string {
  return `/tasks/${taskId}#${TASK_ORDER_SECTION_ID}`
}

/** @deprecated Use {@link taskOrderSectionHref}. */
export function taskOrderHref(taskId: string): string {
  return taskOrderSectionHref(taskId)
}

/**
 * Where a booking stands against its booked start (BE-155). From the start
 * the worker can send an invoice, and a paid invoice completes the booking;
 * Done and Failed are retired.
 */
export type OrderCloseView = {
  /**
   * On or after the booked start with no request waiting: the invoice stage.
   * A booking still stored in the retired CONFLICT counts, like an ACTIVE one.
   */
  started: boolean
  startsAt: Date | null
}

export function orderCloseView(
  order: Pick<OrderItem, 'status' | 'bookedStart'>,
  now = new Date(),
): OrderCloseView {
  const startsAt = new Date(String(order.bookedStart))
  const validStart = Number.isNaN(startsAt.getTime()) ? null : startsAt
  return {
    started:
      (order.status === OrderStatus.Active ||
        order.status === OrderStatus.Conflict) &&
      validStart != null &&
      validStart.getTime() <= now.getTime(),
    startsAt: validStart,
  }
}

/** Where the worker's invoice stands (BE-155). */
export type OrderInvoiceState = 'sent' | 'disputed' | 'paid'

/**
 * `paid` once the worker marked it paid, whatever else; `disputed` while the
 * customer's dispute stands on an unpaid one; else `sent`. Null with no invoice.
 */
export function orderInvoiceState(
  order: Pick<OrderItem, 'invoice'> | null | undefined,
): OrderInvoiceState | null {
  const invoice = order?.invoice
  if (!invoice) return null
  if (invoice.paidAt) return 'paid'
  return invoice.dispute ? 'disputed' : 'sent'
}

/**
 * The invoice total as "£85" or "£61.50"; empty with no invoice. To the penny,
 * never rounded: it is what the customer is asked to pay. Whole pounds drop
 * the ".00", as the agreed price reads.
 */
export function formatOrderInvoiceTotal(
  order: Pick<OrderItem, 'invoice'> | null | undefined,
): string {
  const invoice = order?.invoice
  const amount = invoice?.amount
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return ''
  const pence = Math.round(amount * 100)
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: invoice?.currency || 'GBP',
    minimumFractionDigits: pence % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(pence / 100)
}

/**
 * Whether a pending cancel request lapses at the booked time, so the screen
 * says so. One made before the booked time does (BE-125); one made after it
 * (FE-641, how a job that did not happen is closed) waits for its answer. A
 * booking still stored in the retired CONFLICT never lapsed. While a
 * suspension freezes the booking the lapse waits, so the note goes.
 */
export function cancelRequestLapses(
  order: Pick<OrderItem, 'status' | 'bookedStart' | 'pendingRequest'>,
  frozen: boolean,
): boolean {
  const requestedAt = order.pendingRequest?.requestedAt
  if (frozen || requestedAt == null) return false
  if (order.status === OrderStatus.Conflict) return false
  return (
    new Date(String(requestedAt)).getTime() <
    new Date(String(order.bookedStart)).getTime()
  )
}

export type OrderRequestView = {
  kind: 'RESCHEDULE' | 'CANCEL'
  /** The viewer made the request (can withdraw); otherwise they must answer. */
  mine: boolean
  proposedSlots: NonNullable<OrderItem['pendingRequest']>['proposedSlots']
}

export function orderRequestView(
  order: Pick<OrderItem, 'pendingRequest'>,
  viewerId: string | null | undefined,
): OrderRequestView | null {
  const request = order.pendingRequest
  if (!request) return null
  return {
    kind:
      request.kind === OrderRequestKind.Reschedule ? 'RESCHEDULE' : 'CANCEL',
    mine: Boolean(viewerId && request.requestedByUserId === viewerId),
    proposedSlots: request.proposedSlots,
  }
}

export type OrderTimelineStep = {
  key: string
  label: string
  at?: unknown
  done: boolean
  current: boolean
}

export function orderTimelineSteps(order: OrderItem): OrderTimelineStep[] {
  const status = order.status
  const created: OrderTimelineStep = {
    key: 'created',
    label: 'Order created',
    at: order.createdAt,
    done: true,
    current: false,
  }
  const booked: OrderTimelineStep = {
    key: 'booked',
    label: 'Booked',
    at: order.bookedStart,
    // Open until it is completed or cancelled. That includes a booking still
    // stored in the retired CONFLICT, which waits for an invoice (BE-155).
    done: isOrderClosed(status),
    current: !isOrderClosed(status),
  }

  if (status === OrderStatus.Cancelled) {
    return [
      created,
      booked,
      {
        key: 'cancelled',
        label: 'Order cancelled',
        at: order.closedAt,
        done: true,
        current: true,
      },
    ]
  }

  const completed = status === OrderStatus.Completed
  return [
    created,
    booked,
    {
      key: 'closed',
      label: 'Order completed',
      at: order.closedAt,
      done: completed,
      current: completed,
    },
  ]
}

export function orderLocationLabel(order: OrderItem): string {
  const loc = order.snapshot?.location
  return (
    loc?.address?.trim() ||
    loc?.name?.trim() ||
    'Location shared when your quote was accepted'
  )
}

export function formatOrderAgreedPrice(order: OrderItem): string {
  return formatPounds(orderAgreedPricePence(order))
}
