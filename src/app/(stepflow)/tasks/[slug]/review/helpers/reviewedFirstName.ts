import type { TaskDetailRecord } from '@/app/(task)/tasks/[slug]/helpers/taskDetailUtils'

/** The name the API gives an account that was deleted. */
const DELETED_ACCOUNT_NAME = 'Deleted user'

/**
 * The first name of the person a review is about: the booked worker for the
 * customer, else the customer. Null when there is none to say (a deleted
 * account, a profile with no name): the page then asks about the job.
 */
export function reviewedFirstName(
  task: Pick<TaskDetailRecord, 'quotes' | 'poster'>,
  order: { quoteId: string },
  isCustomer: boolean,
): string | null {
  const profile = isCustomer
    ? task.quotes.find((quote) => quote.id === order.quoteId)?.worker?.profile
    : task.poster?.profile
  const name = profile?.name?.trim()
  if (!name || name === DELETED_ACCOUNT_NAME) return null
  return name.split(/\s+/)[0] ?? null
}
