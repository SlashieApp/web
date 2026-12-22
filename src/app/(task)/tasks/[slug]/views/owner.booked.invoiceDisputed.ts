import type { TaskDetailViewConfig } from './types'

/**
 * Owner disputed the worker's unpaid invoice (FE-641). Slashie does not step
 * in; reviews are open, and the owner can report the worker.
 */
export const ownerBookedInvoiceDisputed: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'invoiceDisputedOwnerHeadline',
  subline: 'invoiceDisputedOwnerSubline',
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
  actions: ['cancelBooking', 'reportOtherParty'],
  primaryAction: 'review',
}
