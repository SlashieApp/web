import type { WorkerSetupViewConfig } from './types'

/** An NI number or a UTR. The API never sends the number back. */
export const setupTaxDetails: WorkerSetupViewConfig = {
  layout: 'screen',
  screen: 'taxDetails',
  subSteps: ['check.taxDetails'],
  sections: ['taxDetailsCheck'],
  primary: 'continue',
}
