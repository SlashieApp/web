import type { TaskDetailViewConfig } from './types'

/** Owner, booking ACTIVE, start time passed, no invoice from the worker yet (FE-641). */
export const ownerBookedReady: TaskDetailViewConfig = {
  pill: 'AWARDED',
  headline: 'readyHeadline',
  subline: 'readyOwnerSubline',
  facts: ['otherParty', 'agreedPrice', 'bookedTime', 'description', 'photos'],
  actions: ['cancelBooking', 'reportOtherParty'],
  primaryAction: 'message',
}
