import type { TaskDetailViewConfig } from './types'

/** Owner, the worker's invoice is sent and not paid (FE-641). */
export const ownerBookedInvoiceSent: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'invoiceSentOwnerHeadline',
  subline: 'invoiceSentOwnerSubline',
  facts: [
    'progress',
    'invoice',
    'agreedPrice',
    'otherParty',
    'bookedTime',
    'description',
    'photos',
  ],
  actions: ['cancelBooking', 'reportOtherParty'],
  primaryAction: 'message',
}
