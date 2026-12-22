import type { TaskDetailViewConfig } from './types'

/** The worker asked to cancel the booking (CANCEL_REQUESTED, or during CONFLICT). */
export const ownerBookedCancelByThem: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'cancelByThemHeadline',
  subline: 'cancelByThemSubline',
  facts: [
    'request',
    'progress',
    'bookedTime',
    'otherParty',
    'agreedPrice',
    'description',
    'photos',
  ],
  primaryAction: 'message',
}
