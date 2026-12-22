import type { BillingViewConfig } from './types'

/** Subscription paused in Stripe. */
export const paused: BillingViewConfig = {
  title: 'unlimited',
  body: 'paused',
  date: null,
  badge: { label: 'paused', tone: 'warning' },
  quotesSent: false,
  meter: false,
  price: null,
  action: 'manageBilling',
  quietAction: false,
  cancelAnytime: false,
  busy: false,
}
