import type { TaskDetailViewConfig } from './types'

/** Owner, booking ACTIVE, before the booked start. */
export const ownerBookedBeforeStart: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'ownerBookedHeadline',
  subline: 'ownerBookedSubline',
  onTheWay: {
    headline: 'onTheWayOwnerHeadline',
    subline: {
      byDue: {
        time: 'onTheWayOwnerSubline',
        none: 'onTheWayOwnerNoTimeSubline',
      },
    },
  },
  facts: ['progress', 'otherParty', 'agreedPrice', 'description', 'photos'],
  actions: ['reschedule', 'cancelBooking'],
  primaryAction: 'message',
}
