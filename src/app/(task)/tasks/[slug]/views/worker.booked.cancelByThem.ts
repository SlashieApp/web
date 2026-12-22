import type { TaskDetailViewConfig } from './types'

/** The owner asked to cancel the booking (CANCEL_REQUESTED, or during CONFLICT). */
export const workerBookedCancelByThem: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'cancelByThemHeadline',
  subline: 'cancelByThemSubline',
  facts: [
    'request',
    'progress',
    'bookedTime',
    'otherParty',
    'agreedPrice',
    'location',
    'description',
    'photos',
  ],
  primaryAction: 'message',
}
