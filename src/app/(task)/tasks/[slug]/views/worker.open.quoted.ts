import type { TaskDetailViewConfig } from './types'

/** Worker, task OPEN, their quote is PENDING. */
export const workerOpenQuoted: TaskDetailViewConfig = {
  pill: 'OPEN',
  headline: 'quoteSentHeadline',
  subline: 'quoteSentSubline',
  facts: [
    'location',
    'categories',
    'description',
    'photos',
    'postedBy',
    'preferredTime',
    'myQuote',
  ],
  primaryAction: 'editQuote',
}
