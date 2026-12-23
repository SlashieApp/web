import { OrderStatus } from '@codegen/schema'

import { type OrderItem, orderInvoiceState } from '@/utils/orderHelpers'

/**
 * How far a booking has got (FE-682, Ryan 22 Dec 2026), for the bar under the
 * booking's headline. The app has the same file (`helpers/bookingProgress.ts`).
 */
export const BOOKING_STAGES = [
  'booked',
  /**
   * The booked day has come, or gone with no invoice yet. It reads "On the
   * way" while the worker is (`Order.onTheWay`, FE-718): not a fifth stage, so
   * a worker who never says it leaves nothing unfilled.
   */
  'jobDay',
  'invoiceSent',
  'paid',
] as const

export type BookingStage = (typeof BOOKING_STAGES)[number]

type StageOrder = Pick<
  OrderItem,
  'status' | 'bookedStart' | 'invoice' | 'onTheWay'
>

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/**
 * The stage a booking is at, in the reader's own time zone. A pending request
 * and a disputed invoice do not move it: the headline speaks for them. Null
 * when there is no bar to draw: no booking, a cancelled one, or one completed
 * before invoices existed (FE-641), which never had the last two stages.
 */
export function bookingStage(
  order: StageOrder | null | undefined,
  now: Date,
): BookingStage | null {
  if (!order || order.status === OrderStatus.Cancelled) return null
  const invoice = orderInvoiceState(order)
  if (invoice === 'paid') return 'paid'
  if (order.status === OrderStatus.Completed) return null
  if (invoice) return 'invoiceSent'
  // They can set off on the evening before an early job.
  if (order.onTheWay) return 'jobDay'
  const start = new Date(String(order.bookedStart))
  if (Number.isNaN(start.getTime())) return 'booked'
  return now >= start || sameDay(now, start) ? 'jobDay' : 'booked'
}

/** The one large figure a booking leads with. */
export type BookingFigure = 'bookedTime' | 'invoiceTotal'

/**
 * Which figure leads: the booked time, then what the invoice asks for once it
 * is sent. The summary leaves the same thing out further down
 * (`summaryFactShown`). Null with no bar.
 */
export function bookingFigure(
  order: StageOrder | null | undefined,
): BookingFigure | null {
  // Any moment will do: time only moves a booking between its first two stages.
  if (!order || bookingStage(order, new Date(0)) == null) return null
  return order.invoice ? 'invoiceTotal' : 'bookedTime'
}
