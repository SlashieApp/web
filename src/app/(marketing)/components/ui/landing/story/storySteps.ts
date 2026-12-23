import type { StoryCopy } from '../phone/phoneCopy'
import type { StoryStage } from './storyState'

/**
 * The customer's five steps, each told once (FE-712). The first three, up to
 * the booking, are the cells under the hero (`BentoSection`)...
 */
export const CELL_STEPS = ['post', 'quotes', 'hire'] as const

export type CellStep = (typeof CELL_STEPS)[number]

/**
 * ...and the story carries on from there: the customer act, then the worker
 * act. The rows, the section index and the phone all work from these lists, so
 * a step is added in one place.
 */
export const CUSTOMER_STAGES = [
  'chat',
  'review',
] as const satisfies readonly StoryStage[]

/** The number of the customer act's first step, after the cells'. */
export const CUSTOMER_FIRST_NUMBER = CELL_STEPS.length + 1

export const WORKER_STAGES = [
  'workerFind',
  'workerQuote',
  'workerProfile',
] as const satisfies readonly StoryStage[]

export type CustomerStage = (typeof CUSTOMER_STAGES)[number]
export type WorkerStage = (typeof WORKER_STAGES)[number]

/** A step of the story: it has a row, a link in the index and a phone screen. */
export type StepStage = CustomerStage | WorkerStage

/** Every step of the story, in reading order. */
export const STEP_STAGES: readonly StepStage[] = [
  ...CUSTOMER_STAGES,
  ...WORKER_STAGES,
]

/** The id of a step's row: where the section index links to. */
export function stepDomId(stage: StepStage): string {
  return `how-it-works-${stage}`
}

export type StoryIndexItem = {
  stage: StepStage
  label: string
  href: string
}

/**
 * The section index's links, one list per act (the customer's, then the
 * worker's), each named by `landing.story.index`.
 */
export function buildIndexGroups(
  index: StoryCopy['index'],
): StoryIndexItem[][] {
  const toItems = (stages: readonly StepStage[]) =>
    stages.map((stage) => ({
      stage,
      label: index[stage],
      href: `#${stepDomId(stage)}`,
    }))
  return [toItems(CUSTOMER_STAGES), toItems(WORKER_STAGES)]
}
