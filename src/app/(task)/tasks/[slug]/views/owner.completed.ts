import type { TaskDetailViewConfig } from './types'

/** Owner, booking COMPLETED (the worker marked their invoice paid). */
export const ownerCompleted: TaskDetailViewConfig = {
  pill: 'COMPLETED',
  headline: 'completedHeadline',
  subline: 'completedSubline',
  facts: [
    'progress',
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
