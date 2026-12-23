import type { CreateTaskStepPart } from './types'

/**
 * "Do you have a budget in mind?" (Ryan 22 Nov): Set a budget (the amount,
 * then what it's for) or Open budget, then the payment methods the poster
 * accepts. The second half of the timing and budget step.
 */
export const budgetPart: CreateTaskStepPart = {
  section: 'budget',
  fields: [
    'budgetMajor',
    'budgetUnit',
    'budgetAnswered',
    'openBudget',
    'budgetCurrency',
    'paymentMethods',
  ],
}
