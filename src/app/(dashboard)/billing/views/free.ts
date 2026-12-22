import type { BillingViewConfig } from './types'

/** Free plan with a trial on offer. */
export const free: BillingViewConfig = {
  title: 'free',
  body: 'free',
  date: null,
  badge: { label: 'free', tone: 'neutral' },
  quotesSent: false,
  meter: true,
  price: 'trialThenPrice',
  action: 'startTrial',
  quietAction: false,
  cancelAnytime: false,
  busy: false,
}
