import type { BillingViewConfig } from './types'

/** Free plan while the price loads: no offer until we know it. */
export const loading: BillingViewConfig = {
  title: 'free',
  body: 'free',
  date: null,
  badge: { label: 'free', tone: 'neutral' },
  quotesSent: false,
  meter: true,
  price: 'loading',
  action: null,
  quietAction: false,
  cancelAnytime: false,
  busy: false,
}
