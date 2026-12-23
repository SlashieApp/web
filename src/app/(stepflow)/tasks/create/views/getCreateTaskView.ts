import type {
  CreateTaskStepId,
  CreateTaskViewInput,
  CreateTaskViewName,
} from './types'

const VIEW_BY_STEP: Record<CreateTaskStepId, CreateTaskViewName> = {
  location: 'create.location',
  details: 'create.details',
  photos: 'create.photos',
  timingBudget: 'create.timingBudget',
  review: 'create.review',
}

/** The one place that decides what /tasks/create shows. */
export function getCreateTaskView({
  session,
  step,
}: CreateTaskViewInput): CreateTaskViewName {
  if (session === 'guest') return 'create.signIn'
  if (session === 'loading') return 'create.loading'
  if (session === 'error') return 'create.loadError'
  if (session === 'unverified') return 'create.verifyEmail'
  return VIEW_BY_STEP[step]
}
