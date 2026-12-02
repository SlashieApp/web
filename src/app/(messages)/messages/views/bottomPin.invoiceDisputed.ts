import type { BottomPinViewConfig } from './types'

/**
 * The customer disputed the invoice: the worker sends a corrected one, or
 * still marks it paid.
 */
export const bottomPinInvoiceDisputed: BottomPinViewConfig = {
  subline: true,
  controls: 'invoice',
}
