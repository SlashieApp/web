import type { TaskDetailViewName } from '@/app/(task)/tasks/[slug]/views/types'

import type { ThreadPinViewName } from './types'

/**
 * Task detail's view → the top pin under a task thread's header. Null while
 * the task loads, and for viewers who can't be in a task thread.
 *
 * Also null while an open task has no quote and no booking, for its owner and
 * for a worker who has not quoted (Ryan 23 Nov, FE-608): there is no time and
 * no live status to pin. The conversation's "Asked to quote" item carries the
 * card and, for the worker, the way to answer.
 */
const PIN_BY_TASK_VIEW: Record<TaskDetailViewName, ThreadPinViewName | null> = {
  loading: null,
  'owner.open.noQuotes': null,
  'owner.open.quotes': 'pin.quotes',
  'owner.booked.beforeStart': 'pin.booking',
  'owner.booked.ready': 'pin.booking',
  'owner.booked.invoiceSent': 'pin.booking',
  'owner.booked.invoiceDisputed': 'pin.booking',
  'owner.booked.rescheduleByMe': 'pin.booking',
  'owner.booked.rescheduleByThem': 'pin.booking',
  'owner.booked.cancelByMe': 'pin.booking',
  'owner.booked.cancelByThem': 'pin.booking',
  'owner.completed': 'pin.closed',
  'owner.bookingCancelled': 'pin.closed',
  'owner.cancelled': 'pin.closed',
  'worker.booked.beforeStart': 'pin.booking',
  'worker.booked.setOff': 'pin.booking',
  'worker.booked.onTheWay': 'pin.booking',
  'worker.booked.ready': 'pin.booking',
  'worker.booked.invoiceSent': 'pin.booking',
  'worker.booked.invoiceDisputed': 'pin.booking',
  'worker.booked.rescheduleByMe': 'pin.booking',
  'worker.booked.rescheduleByThem': 'pin.booking',
  'worker.booked.cancelByMe': 'pin.booking',
  'worker.booked.cancelByThem': 'pin.booking',
  'worker.completed': 'pin.closed',
  'worker.bookingCancelled': 'pin.closed',
  'worker.open.notQuoted': null,
  'worker.open.quoted': 'pin.myQuote',
  'worker.open.closed': 'pin.status',
  'worker.bookedByOther': 'pin.closed',
  'worker.completedByOther': 'pin.closed',
  'worker.otherBookingEnded': 'pin.closed',
  'customer.open': null,
  'guest.open': null,
  'visitor.awarded': 'pin.closed',
  'visitor.completed': 'pin.closed',
  'visitor.cancelled': 'pin.closed',
}

export function getThreadPinView(
  view: TaskDetailViewName,
): ThreadPinViewName | null {
  return PIN_BY_TASK_VIEW[view]
}
