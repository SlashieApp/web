import type { TaskDetailViewConfig } from './types'

/**
 * Owner, task OPEN, one or more pending (live) quotes. The quotes lead the
 * page and are the main button (FE-682, Ryan 22 Dec 2026), so the summary
 * under them is headed for what it is, with nothing more to say.
 */
export const ownerOpenQuotes: TaskDetailViewConfig = {
  pill: 'OPEN',
  headline: 'ownerTaskHeadline',
  subline: null,
  lead: 'quotes',
  facts: [
    'location',
    'categories',
    'description',
    'photos',
    'preferredTime',
    'budget',
  ],
  primaryAction: 'compareQuotes',
}
