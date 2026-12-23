import type { TaskDetailViewConfig } from './types'

/**
 * Booked worker who has said they are on the way (`Order.onTheWay`, FE-718),
 * until the booked start. The same facts as `worker.booked.setOff`, so nothing
 * moves when they say it.
 */
export const workerBookedOnTheWay: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'onTheWayWorkerHeadline',
  subline: {
    byDue: {
      time: 'onTheWayWorkerSubline',
      none: 'onTheWayWorkerNoTimeSubline',
    },
  },
  facts: [
    'progress',
    'location',
    'otherParty',
    'agreedPrice',
    'description',
    'photos',
  ],
  actions: ['reschedule', 'cancelBooking'],
  primaryAction: 'message',
}
