import { TASK_DETAIL_VIEWS } from '../views'
import type { TaskDetailAction, TaskDetailViewName } from '../views/types'
import type { TaskDetailPermissions } from './getTaskDetailPermissions'

/**
 * The view's actions that Help & actions offers now. Booking actions need a
 * live booking that isn't frozen (BE-108), but reporting the other person
 * stays. "I'm on my way" follows the API (`canMarkOnTheWay`, FE-718): it goes
 * once it is said. Withdraw quote follows the API (`canWithdrawQuote`): a pending quote
 * can go once someone else is booked or the booking ended (BE-116), and the
 * owner isn't told.
 */
export function availableActions(
  view: TaskDetailViewName,
  permissions: Pick<
    TaskDetailPermissions,
    'showOrderActions' | 'canMarkOnTheWay' | 'canWithdrawQuote'
  >,
): TaskDetailAction[] {
  return (TASK_DETAIL_VIEWS[view].actions ?? []).filter((action) => {
    if (action === 'withdrawQuote') return permissions.canWithdrawQuote
    if (action === 'onMyWay') return permissions.canMarkOnTheWay
    return permissions.showOrderActions || action === 'reportOtherParty'
  })
}
