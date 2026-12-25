import type { TaskDetailPermissions } from '@/app/(task)/tasks/[slug]/helpers/getTaskDetailPermissions'

/**
 * What /tasks/[id]/quote shows, one name per situation (see README.md). The
 * Expo app's `getQuoteView.ts` decides the same way.
 */
export type QuoteView =
  | 'loading'
  | 'loadFailed'
  | 'notFound'
  | 'owner'
  | 'accepted'
  | 'closed'
  | 'cannotSend'
  | 'guest'
  | 'verifyEmail'
  | 'workerProfile'
  | 'limitReached'
  | 'editQuote'
  | 'newQuote'

export type QuoteViewInput = {
  /**
   * The task itself. The server sends it with the page; when it can't, the page
   * asks for it, and it can be on its way, or turn out not to be there.
   */
  task: 'ready' | 'loading' | 'missing'
  /** The task, their account or their own quote could not be fetched. */
  loadFailed: boolean
  isAuthenticated: boolean
  /** Signed in, and their account has not arrived yet. */
  accountLoading: boolean
  emailVerified: boolean
  /** The customer accepted this person's quote. */
  quoteAccepted: boolean
  /** This month's free quotes are used up. */
  quoteLimitReached: boolean
  permissions: Pick<
    TaskDetailPermissions,
    | 'isOwner'
    | 'isOpen'
    | 'isSuspended'
    | 'hasWorkerProfile'
    | 'hasPendingQuote'
    | 'canSubmitQuote'
  >
}

/**
 * The first situation that fits. What could not be loaded comes before
 * everything that would be a guess without it (FE-746). Then what nobody can do
 * anything about, so no one logs in, verifies an email or pays for a task that
 * takes no quotes. Then the checks, in the order they can be done (FE-686): the
 * email, the worker profile, the month's free quotes.
 */
export function getQuoteView({
  task,
  loadFailed,
  isAuthenticated,
  accountLoading,
  emailVerified,
  quoteAccepted,
  quoteLimitReached,
  permissions,
}: QuoteViewInput): QuoteView {
  if (loadFailed) return 'loadFailed'
  if (task === 'loading' || (isAuthenticated && accountLoading)) {
    return 'loading'
  }
  if (task === 'missing') return 'notFound'
  if (permissions.isOwner) return 'owner'
  if (quoteAccepted) return 'accepted'
  if (!permissions.isOpen) return 'closed'
  if (permissions.isSuspended) return 'cannotSend'
  if (!isAuthenticated) return 'guest'
  if (!emailVerified) return 'verifyEmail'
  if (!permissions.hasWorkerProfile) return 'workerProfile'
  // The limit counts tasks: a quote already sent can always be updated.
  if (quoteLimitReached && !permissions.hasPendingQuote) return 'limitReached'
  if (!permissions.canSubmitQuote) return 'cannotSend'
  return permissions.hasPendingQuote ? 'editQuote' : 'newQuote'
}
