import type { TaskDetailViewConfig } from './types'

/** Booked worker, their invoice is sent and not paid (FE-641). */
export const workerBookedInvoiceSent: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'invoiceSentWorkerHeadline',
  subline: 'invoiceSentWorkerSubline',
  facts: [
    'progress',
    'invoice',
    'agreedPrice',
    'otherParty',
    'bookedTime',
    'description',
    'photos',
  ],
  actions: ['cancelBooking'],
  primaryAction: 'markPaid',
}
