import type { TaskDetailViewConfig } from './types'

/**
 * The customer disputed the booked worker's unpaid invoice (FE-641): send a
 * corrected one, or mark it paid if it was paid. Reviews are open.
 */
export const workerBookedInvoiceDisputed: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'invoiceDisputedWorkerHeadline',
  subline: 'invoiceDisputedWorkerSubline',
  facts: [
    'progress',
    'invoice',
    'agreedPrice',
    'otherParty',
    'bookedTime',
    'reviews',
    'description',
    'photos',
  ],
  actions: ['cancelBooking'],
  primaryAction: 'sendInvoice',
}
