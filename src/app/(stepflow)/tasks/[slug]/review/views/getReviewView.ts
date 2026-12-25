/** What `/tasks/[id]/review` shows (see README.md). */
export type ReviewView =
  | 'loading'
  | 'guest'
  | 'loadFailed'
  | 'notParty'
  | 'locked'
  | 'taskSuspended'
  | 'counterpartySuspended'
  | 'editReview'
  | 'cancelled'
  | 'notFinished'
  | 'newReview'
  | 'cannotReview'

export type ReviewViewInput = {
  /** The task, the account or the review is still on its way. */
  loading: boolean
  isAuthenticated: boolean
  /** The task, the account or the review could not be fetched. */
  loadFailed: boolean
  /** The customer, or the worker who was booked. */
  isParty: boolean
  /** Their own review: none yet, inside its 48 hours, or past them. */
  review: 'none' | 'editable' | 'locked'
  /** Frozen by a suspension (BE-108): the task's own, or the other person's. */
  frozenBy: 'task' | 'counterparty' | null
  /** The booking, or the whole task, was cancelled. */
  isCancelled: boolean
  /** The invoice is paid or disputed (`canReviewOrder`). */
  reviewsOpen: boolean
  /** The API takes a review from them now. */
  canSubmit: boolean
}

/** One situation, first match wins, in the order of the table in README.md. */
export function getReviewView(input: ReviewViewInput): ReviewView {
  if (input.loading) return 'loading'
  if (!input.isAuthenticated) return 'guest'
  if (input.loadFailed) return 'loadFailed'
  if (!input.isParty) return 'notParty'
  // Nobody can change it any more, so a suspension has nothing to add.
  if (input.review === 'locked') return 'locked'
  if (input.frozenBy === 'task') return 'taskSuspended'
  if (input.frozenBy === 'counterparty') return 'counterpartySuspended'
  if (input.review === 'editable') return 'editReview'
  if (!input.reviewsOpen) return input.isCancelled ? 'cancelled' : 'notFinished'
  return input.canSubmit ? 'newReview' : 'cannotReview'
}
