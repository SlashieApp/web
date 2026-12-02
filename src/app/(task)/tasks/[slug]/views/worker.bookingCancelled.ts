import type { TaskDetailViewConfig } from './types'

/** Booked worker, booking CANCELLED (a cancel request was accepted). */
export const workerBookingCancelled: TaskDetailViewConfig = {
  pill: 'CANCELLED',
  headline: 'bookingCancelledHeadline',
  subline: 'bookingCancelledWorkerSubline',
  // The invoice and the reviews show only when there are any: a dispute
  // opens reviews, and they stay open if the booking is then cancelled.
  facts: ['record', 'invoice', 'otherParty', 'agreedPrice', 'reviews'],
  primaryAction: 'browseTasks',
}
