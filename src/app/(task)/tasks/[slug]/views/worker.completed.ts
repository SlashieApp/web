import type { TaskDetailViewConfig } from './types'

/** Booked worker, booking COMPLETED. */
export const workerCompleted: TaskDetailViewConfig = {
  pill: 'COMPLETED',
  headline: 'completedHeadline',
  subline: 'completedSubline',
  facts: [
    'record',
    'invoice',
    'otherParty',
    'agreedPrice',
    'bookedTime',
    'reviews',
    'description',
    'photos',
  ],
  primaryAction: 'review',
}
