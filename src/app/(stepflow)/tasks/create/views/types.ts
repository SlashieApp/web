import type { CreateTaskFormFieldValues } from '../createTaskFormSchema'

/** The five steps of the create flow, in order (README.md). */
export type CreateTaskStepId =
  | 'location'
  | 'details'
  | 'photos'
  | 'timingBudget'
  | 'review'

export type CreateTaskViewName =
  | 'create.signIn'
  | 'create.loading'
  | 'create.loadError'
  | 'create.verifyEmail'
  | 'create.location'
  | 'create.details'
  | 'create.photos'
  | 'create.timingBudget'
  | 'create.review'

export type CreateTaskViewInput = {
  /**
   * No session: log in first. Loading: the account isn't known yet. Error: it
   * failed to load. Unverified: the email isn't verified, so posting waits.
   */
  session: 'guest' | 'loading' | 'error' | 'unverified' | 'ready'
  step: CreateTaskStepId
}

/** Blocks a step renders, in order. */
export type CreateTaskSection =
  | 'location'
  | 'address'
  | 'basics'
  | 'photos'
  | 'timing'
  | 'budget'
  | 'summary'

/**
 * One question's part of a step that asks two: the block it draws and the
 * fields it asks for.
 */
export type CreateTaskStepPart = {
  section: CreateTaskSection
  fields: readonly (keyof CreateTaskFormFieldValues)[]
}

/**
 * Where the map sits. `full` (location) is the map the poster moves: the top
 * of the screen on phones and tablets, the whole stage behind the card on
 * desktop. `desktopBand` (every later step) is a still band above the form on
 * desktop; phones and tablets give the form the whole screen (FE-355).
 */
export type CreateTaskMapMode = 'full' | 'desktopBand'

export type CreateTaskStepView = {
  layout: 'step'
  step: CreateTaskStepId
  map: CreateTaskMapMode
  sections: readonly CreateTaskSection[]
  /** Fields checked before leaving the step. */
  fields: readonly (keyof CreateTaskFormFieldValues)[]
  primary: 'continue' | 'post'
}

export type CreateTaskViewConfig =
  | { layout: 'redirect'; to: 'login' }
  | { layout: 'splash' }
  | { layout: 'error' }
  | { layout: 'verifyEmail' }
  | CreateTaskStepView
