import { TaskBudgetUnit } from '@codegen/schema'

import {
  type TaskBudgetLike,
  hasTaskBudget,
  taskBudgetUnit,
} from '@/app/(task)/helpers/taskBudget/taskBudget'
import { quoteBudgetComparison } from '@/app/(task)/tasks/[slug]/helpers/quoteBudgetComparison'
import { formatMessage } from '@/i18n/loadPageI11n'
import { formatPriceAmount } from '@/utils/price'

import type bag from '../i11n.json'

type PriceCopy = Pick<(typeof bag)['en']['price'], 'under' | 'same' | 'over'>

/**
 * The customer's budget in pounds when it is a price for the whole job, which
 * is what a quote is too. Null for an open budget, or one by the hour, day or
 * item.
 */
export function fixedTaskBudget(budget: TaskBudgetLike): number | null {
  if (!hasTaskBudget(budget)) return null
  return taskBudgetUnit(budget) === TaskBudgetUnit.Total ? budget.amount : null
}

/**
 * Where a typed price stands against the customer's budget: "£35 under their
 * £120 budget". Null when there is nothing fair to compare: no price yet, or
 * no fixed budget (`fixedTaskBudget`).
 */
export function quoteBudgetLine(
  pounds: number | null,
  budget: TaskBudgetLike,
  copy: PriceCopy,
): string | null {
  const fixed = fixedTaskBudget(budget)
  if (pounds === null || fixed === null) return null
  const to = quoteBudgetComparison(fixed, pounds)
  const words = { budget: formatPriceAmount(fixed) }
  if (to.kind === 'match') return formatMessage(copy.same, words)
  return formatMessage(copy[to.kind], {
    ...words,
    difference: formatPriceAmount(to.difference),
  })
}
