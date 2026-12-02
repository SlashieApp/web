import type { BottomPinViewConfig } from './types'

/**
 * The worker sent an invoice: the customer pays them directly, or disputes
 * it. Slashie takes no payment, so there is no Pay button here.
 */
export const bottomPinPayInvoice: BottomPinViewConfig = {
  subline: true,
  controls: 'invoice',
}
