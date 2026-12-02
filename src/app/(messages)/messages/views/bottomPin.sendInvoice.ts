import type { BottomPinViewConfig } from './types'

/** The booked start has passed and no invoice is sent: the worker sends it. */
export const bottomPinSendInvoice: BottomPinViewConfig = {
  subline: true,
  controls: 'invoice',
}
