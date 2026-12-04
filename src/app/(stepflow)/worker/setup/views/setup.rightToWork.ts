import type { WorkerSetupViewConfig } from './types'

/** A Home Office share code, checked by hand. Shows where the check stands. */
export const setupRightToWork: WorkerSetupViewConfig = {
  layout: 'screen',
  screen: 'rightToWork',
  subSteps: ['check.rightToWork'],
  sections: ['rightToWorkCheck'],
  primary: 'continue',
}
