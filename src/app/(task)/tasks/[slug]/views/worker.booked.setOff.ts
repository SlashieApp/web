import type { TaskDetailViewConfig } from './types'

/**
 * Booked worker, booking ACTIVE, before the booked start, and the API lets
 * them say they have set off (FE-718, Ryan 23 Dec 2026): on the day, once for
 * each booked time. The address comes first, as it does from the start.
 */
export const workerBookedSetOff: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'workerBookedHeadline',
  subline: 'workerSetOffSubline',
  facts: [
    'progress',
    'location',
    'otherParty',
    'agreedPrice',
    'description',
    'photos',
  ],
  actions: ['reschedule', 'cancelBooking'],
  primaryAction: 'onMyWay',
}
