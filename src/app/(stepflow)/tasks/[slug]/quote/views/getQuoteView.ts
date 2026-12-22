import type { TaskDetailPermissions } from '@/app/(task)/tasks/[slug]/helpers/getTaskDetailPermissions'

/**
 * What /tasks/[id]/quote shows, one name per situation (see README.md). The
 * Expo app's `getQuoteView.ts` decides the same way.
 */
export type QuoteView =
  | 'loading'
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
 * The first situation that fits. What nobody can do anything about comes
 * first, so no one logs in, verifies an email or pays for a task that takes no
 * quotes. Then the checks, in the order they can be done (FE-686): the email,
 * the worker profile, the month's free quotes.
 */
export function getQuoteView({
  isAuthenticated,
  accountLoading,
  emailVerified,
  quoteAccepted,
  quoteLimitReached,
  permissions,
}: QuoteViewInput): QuoteView {
  if (isAuthenticated && accountLoading) return 'loading'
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
