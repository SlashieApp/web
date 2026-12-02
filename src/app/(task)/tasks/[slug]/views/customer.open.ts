import type { TaskDetailViewConfig } from './types'

/** Signed in without a worker profile, task OPEN. */
export const customerOpen: TaskDetailViewConfig = {
  pill: 'OPEN',
  headline: {
    byBudget: {
      fixed: 'earnHeadline',
      hourly: 'earnHourlyHeadline',
      daily: 'earnDailyHeadline',
      weekly: 'earnWeeklyHeadline',
      visit: 'earnVisitHeadline',
      item: 'earnItemHeadline',
      custom: 'earnCustomHeadline',
      none: 'openQuotesHeadline',
    },
  },
  subline: 'customerSubline',
  facts: [
    'location',
    'categories',
    'description',
    'photos',
    'postedBy',
    'preferredTime',
    'payment',
  ],
  primaryAction: 'becomeWorker',
}
