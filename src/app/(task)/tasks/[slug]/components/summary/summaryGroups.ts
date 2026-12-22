import type { BookingFigure } from '../../helpers/bookingProgress'
import type { TaskSummaryFact } from '../../views/types'

/**
 * The summary's facts as headed groups on a timeline (FE-638, Ryan 2 Dec
 * 2026). A view still lists facts in order (`views/*.ts`); this sorts them
 * into the groups the card draws. The app has the same file
 * (`helpers/summaryGroups.ts`).
 *
 * - A group sits where the view lists its first fact, and keeps its facts in
 *   the view's order. So an open task reads Location, Task, Posted by, When,
 *   Budget, and a booking keeps the order its state lists.
 * - A group with nothing to show is left out, so there is never a heading
 *   over nothing.
 * - A pending request is not a group: it stays under the headline, which
 *   already says who asked.
 * - Nor is how far the booking has got (`progress`, FE-682): its figure and
 *   bar lead the card. What it leads with is not repeated in a group.
 */
export type TaskSummaryGroupKey =
  | 'location'
  /** Categories, description, photos. */
  | 'task'
  | 'postedBy'
  /** Your worker, or Your customer. */
  | 'otherParty'
  /** The task's preferred time. */
  | 'when'
  /** The booked time. */
  | 'schedule'
  | 'budget'
  /** Payment methods alone, when the headline already gives the amount. */
  | 'payment'
  /** The viewer's own quote against the budget. */
  | 'quote'
  /** The agreed total of a booking. */
  | 'price'
  /** The worker's invoice (FE-641). */
  | 'invoice'
  | 'record'
  | 'reviews'

/** The group each fact belongs to. Null: drawn under the headline, above the line. */
export const SUMMARY_FACT_GROUP: Record<
  TaskSummaryFact,
  TaskSummaryGroupKey | null
> = {
  request: null,
  progress: null,
  location: 'location',
  categories: 'task',
  description: 'task',
  photos: 'task',
  postedBy: 'postedBy',
  otherParty: 'otherParty',
  preferredTime: 'when',
  bookedTime: 'schedule',
  budget: 'budget',
  payment: 'payment',
  myQuote: 'quote',
  agreedPrice: 'price',
  invoice: 'invoice',
  record: 'record',
  reviews: 'reviews',
}

/**
 * The groups whose heading carries a pencil for the poster while the task can
 * be edited: the ones Edit task changes.
 */
export const SUMMARY_EDITABLE_GROUPS: readonly TaskSummaryGroupKey[] = [
  'location',
  'task',
  'when',
  'budget',
]

/** What decides whether a fact has anything to show. */
export type TaskSummaryFactState = {
  /** The task has loaded. Until then the public facts show as skeletons. */
  loaded: boolean
  /** The viewer is on the task's booking. */
  hasOrder: boolean
  /** The booking's worker has sent an invoice. */
  hasInvoice: boolean
  /** The figure the booking leads with (`bookingFigure`); null with no bar. */
  leadFigure: BookingFigure | null
  /** Reviews are open on the booking: its invoice is paid or disputed. */
  reviewsOpen: boolean
  /** The viewer has a quote with a price. */
  hasMyQuote: boolean
  /** The poster accepts at least one known payment method. */
  hasPayment: boolean
  hasCategories: boolean
  hasDescription: boolean
  hasPhotos: boolean
  /** The poster is known and is not the viewer. */
  hasPoster: boolean
}

/** Whether the fact draws anything. Each fact component returns null on the same condition. */
export function summaryFactShown(
  fact: TaskSummaryFact,
  state: TaskSummaryFactState,
): boolean {
  switch (fact) {
    case 'budget':
    case 'preferredTime':
    case 'location':
    // A request decides for itself; it has no heading to leave empty.
    case 'request':
      return true
    case 'payment':
      return state.hasPayment
    case 'myQuote':
      return state.hasMyQuote
    case 'progress':
      return state.leadFigure != null
    case 'bookedTime':
      return state.hasOrder && state.leadFigure !== 'bookedTime'
    case 'agreedPrice':
    case 'record':
      return state.hasOrder
    case 'otherParty':
      return state.loaded && state.hasOrder
    case 'reviews':
      return state.loaded && state.hasOrder && state.reviewsOpen
    case 'invoice':
      return state.loaded && state.hasInvoice
    // Skeleton lines stand in while loading.
    case 'categories':
      return !state.loaded || state.hasCategories
    case 'description':
      return !state.loaded || state.hasDescription
    case 'photos':
      return state.hasPhotos
    case 'postedBy':
      return state.hasPoster
  }
}

export type TaskSummaryGroup = {
  key: TaskSummaryGroupKey
  facts: TaskSummaryFact[]
}

export type TaskSummaryLayout = {
  /** Facts under the headline, above the line. */
  lead: TaskSummaryFact[]
  groups: TaskSummaryGroup[]
}

/**
 * The view's facts as the card draws them: the lead facts, then the groups in
 * order. `shown` says whether a fact has anything to draw (`summaryFactShown`
 * here; the app asks each fact for its row).
 */
export function taskSummaryLayout(
  facts: readonly TaskSummaryFact[],
  shown: (fact: TaskSummaryFact) => boolean,
): TaskSummaryLayout {
  const lead: TaskSummaryFact[] = []
  const groups: TaskSummaryGroup[] = []
  for (const fact of facts) {
    if (!shown(fact)) continue
    const key = SUMMARY_FACT_GROUP[fact]
    if (key == null) {
      lead.push(fact)
      continue
    }
    const group = groups.find((entry) => entry.key === key)
    if (group) group.facts.push(fact)
    else groups.push({ key, facts: [fact] })
  }
  return { lead, groups }
}
