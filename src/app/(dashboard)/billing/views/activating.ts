import type { BillingViewConfig } from './types'

/** Back from Checkout, waiting for Stripe: no buttons, so no second Checkout. */
export const activating: BillingViewConfig = {
  title: 'unlimited',
  body: 'activating',
  date: null,
  badge: { label: 'activating', tone: 'neutral' },
  quotesSent: false,
  meter: false,
  price: null,
  action: null,
  quietAction: false,
  cancelAnytime: false,
  busy: true,
}
