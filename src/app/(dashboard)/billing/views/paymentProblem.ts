import type { BillingViewConfig } from './types'

/** Past due or unpaid: quoting is blocked until payment is fixed. */
export const paymentProblem: BillingViewConfig = {
  title: 'unlimited',
  body: 'paymentProblem',
  date: null,
  badge: { label: 'paymentProblem', tone: 'danger' },
  quotesSent: false,
  meter: false,
  price: null,
  action: 'fixPayment',
  quietAction: false,
  cancelAnytime: false,
  busy: false,
}
