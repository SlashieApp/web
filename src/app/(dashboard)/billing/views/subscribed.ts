import type { BillingViewConfig } from './types'

/** Paying subscriber. */
export const subscribed: BillingViewConfig = {
  title: 'unlimited',
  body: 'subscribed',
  date: 'currentPeriodEnd',
  badge: { label: 'active', tone: 'success' },
  quotesSent: true,
  meter: false,
  price: 'price',
  action: 'manageBilling',
  quietAction: true,
  cancelAnytime: false,
  busy: false,
}
