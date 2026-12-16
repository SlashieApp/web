import type { ProfileViewConfig } from './types'

/**
 * Finished worker, hidden from other people until their checks are complete
 * (FE-661, API `hiddenForVerification`). Comes before the private switch:
 * making the profile public would not show it, so the checks come first.
 */
export const workerChecksNeeded: ProfileViewConfig = {
  badge: { label: 'actionRequired', tone: 'danger' },
  publicLink: 'preview',
  nextStep: 'finishChecks',
  workerCard: 'live',
}
