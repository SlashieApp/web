import type { BillingViewConfig } from './types'

/** Free plan, but the price didn't load: retry instead of an offer. */
export const priceUnavailable: BillingViewConfig = {
  title: 'free',
  body: 'priceUnavailable',
  date: null,
  badge: { label: 'free', tone: 'neutral' },
  quotesSent: false,
  meter: true,
  price: null,
  action: 'retryPricing',
  quietAction: false,
  cancelAnytime: false,
  busy: false,
}
