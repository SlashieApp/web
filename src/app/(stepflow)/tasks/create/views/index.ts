import { createDetails } from './create.details'
import { createLoadError } from './create.loadError'
import { createLoading } from './create.loading'
import { createLocation } from './create.location'
import { createPhotos } from './create.photos'
import { createReview } from './create.review'
import { createSignIn } from './create.signIn'
import { createTimingBudget } from './create.timingBudget'
import { createVerifyEmail } from './create.verifyEmail'
import type {
  CreateTaskStepId,
  CreateTaskStepView,
  CreateTaskViewConfig,
  CreateTaskViewName,
} from './types'

export { addressPart } from './create.address'
export { getCreateTaskView } from './getCreateTaskView'
export type {
  CreateTaskMapMode,
  CreateTaskSection,
  CreateTaskStepId,
  CreateTaskStepPart,
  CreateTaskStepView,
  CreateTaskViewConfig,
  CreateTaskViewInput,
  CreateTaskViewName,
} from './types'

export const CREATE_TASK_VIEWS: Record<
  CreateTaskViewName,
  CreateTaskViewConfig
> = {
  'create.signIn': createSignIn,
  'create.loading': createLoading,
  'create.loadError': createLoadError,
  'create.verifyEmail': createVerifyEmail,
  'create.location': createLocation,
  'create.details': createDetails,
  'create.photos': createPhotos,
  'create.timingBudget': createTimingBudget,
  'create.review': createReview,
}

/** Step screens in flow order. */
export const CREATE_TASK_STEPS: readonly CreateTaskStepView[] = [
  createLocation,
  createDetails,
  createPhotos,
  createTimingBudget,
  createReview,
] as CreateTaskStepView[]

export function createTaskStep(id: CreateTaskStepId): CreateTaskStepView {
  return CREATE_TASK_STEPS.find(
    (step) => step.step === id,
  ) as CreateTaskStepView
}
