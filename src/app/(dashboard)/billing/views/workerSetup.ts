import type { BillingViewConfig } from './types'

/** Worker setup unfinished: plans start after setup. */
export const workerSetup: BillingViewConfig = {
  title: 'finishSetup',
  body: 'workerSetup',
  date: null,
  badge: null,
  quotesSent: false,
  meter: false,
  price: null,
  action: 'finishSetup',
  quietAction: false,
  cancelAnytime: false,
  busy: false,
}
