import type { BillingViewConfig } from './types'

/** Checkout started but not finished (Stripe incomplete). */
export const incomplete: BillingViewConfig = {
  title: 'unlimited',
  body: 'incomplete',
  date: null,
  badge: { label: 'notFinished', tone: 'warning' },
  quotesSent: false,
  meter: false,
  price: null,
  action: 'checkAgain',
  quietAction: false,
  cancelAnytime: false,
  busy: false,
}
