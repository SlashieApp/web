import type { WorkerSetupViewConfig } from './types'

/** An ID check through a provider. None is connected yet, so it says "coming soon". */
export const setupIdentity: WorkerSetupViewConfig = {
  layout: 'screen',
  screen: 'identity',
  subSteps: ['check.identity'],
  sections: ['identityCheck'],
  primary: 'continue',
}
