import type { TaskDetailViewConfig } from './types'

/** Booked worker, start time passed, no invoice sent yet (FE-641). */
export const workerBookedReady: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'readyHeadline',
  subline: 'readyWorkerSubline',
  facts: [
    'location',
    'otherParty',
    'agreedPrice',
    'bookedTime',
    'description',
    'photos',
  ],
  actions: ['cancelBooking'],
  primaryAction: 'sendInvoice',
}
