import type { BottomPinViewConfig } from './types'

/** The invoice is sent: the worker marks it paid once they have been paid. */
export const bottomPinMarkPaid: BottomPinViewConfig = {
  subline: true,
  controls: 'invoice',
}
