import type { TaskDetailViewConfig } from './types'

/** Owner, task CANCELLED: it can be reopened for quotes (BE-108). */
export const ownerCancelled: TaskDetailViewConfig = {
  pill: 'CANCELLED',
  headline: 'cancelledHeadline',
  subline: 'cancelledOwnerSubline',
  facts: [
    'location',
    'categories',
    'description',
    'photos',
    'preferredTime',
    'budget',
  ],
  primaryAction: 'reopen',
}
