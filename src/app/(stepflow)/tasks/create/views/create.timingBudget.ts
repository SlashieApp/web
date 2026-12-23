import { budgetPart } from './create.budget'
import { timingPart } from './create.timing'
import type { CreateTaskViewConfig } from './types'

/** When it is needed, then the budget: one screen, a titled section each. */
export const createTimingBudget: CreateTaskViewConfig = {
  layout: 'step',
  step: 'timingBudget',
  map: 'desktopBand',
  sections: [timingPart.section, budgetPart.section],
  fields: [...timingPart.fields, ...budgetPart.fields],
  primary: 'continue',
}
