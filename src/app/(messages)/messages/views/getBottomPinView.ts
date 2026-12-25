import { ThreadAttentionKind } from '@codegen/schema'

import type { TaskDetailViewName } from '@/app/(task)/tasks/[slug]/views/types'

import type { BottomPinViewInput, BottomPinViewName } from './types'

/**
 * Each ask, the task detail views that show it, and the bottom pin for it.
 * Compare quotes has none: the quote cards in the timeline handle it.
 *
 * Partial on purpose: the API adds asks over time, and a kind this build has
 * no pin for must show nothing, not crash the thread, and must not break the
 * type check when the schema is regenerated.
 */
const BOTTOM_PIN_BY_ASK: Partial<
  Record<
    ThreadAttentionKind,
    { views: readonly TaskDetailViewName[]; pin: BottomPinViewName }
  >
> = {
  [ThreadAttentionKind.AnswerReschedule]: {
    views: ['owner.booked.rescheduleByThem', 'worker.booked.rescheduleByThem'],
    pin: 'bottomPin.reschedule',
  },
  [ThreadAttentionKind.AnswerCancel]: {
    views: ['owner.booked.cancelByThem', 'worker.booked.cancelByThem'],
    pin: 'bottomPin.cancel',
  },
  // The invoice (BE-155, FE-641). The worker sends it from the booked start,
  // then marks it paid; a dispute sends them back to it. The customer is
  // told there is an invoice to pay.
  [ThreadAttentionKind.SendInvoice]: {
    views: ['worker.booked.ready'],
    pin: 'bottomPin.sendInvoice',
  },
  [ThreadAttentionKind.MarkInvoicePaid]: {
    views: ['worker.booked.invoiceSent'],
    pin: 'bottomPin.markPaid',
  },
  [ThreadAttentionKind.InvoiceDisputed]: {
    views: ['worker.booked.invoiceDisputed'],
    pin: 'bottomPin.invoiceDisputed',
  },
  [ThreadAttentionKind.PayInvoice]: {
    views: ['owner.booked.invoiceSent'],
    pin: 'bottomPin.payInvoice',
  },
  // A customer asked this worker to quote (BE-123, FE-507): only while task
  // detail is the open, not-quoted view, so a quote sent, Not for me or a
  // task that moved on never leaves buttons the API would refuse.
  [ThreadAttentionKind.QuoteInvitation]: {
    views: ['worker.open.notQuoted'],
    pin: 'bottomPin.quoteInvitation',
  },
}

/** Task detail's view for this side while `kind` waits on them; null if it asks nothing of a booking. */
export function askView(
  kind: ThreadAttentionKind,
  party: 'owner' | 'worker',
): TaskDetailViewName | null {
  const views = BOTTOM_PIN_BY_ASK[kind]?.views ?? []
  return views.find((view) => view.startsWith(`${party}.booked.`)) ?? null
}

/**
 * The one thing that needs the viewer now, above the composer. Shown only
 * when the API's `thread.attention` and task detail's view agree, so it hides
 * as soon as the viewer answers (task detail updates first) and never shows
 * controls task detail wouldn't.
 */
export function getBottomPinView({
  attention,
  view,
}: BottomPinViewInput): BottomPinViewName | null {
  if (!attention) return null
  const ask = BOTTOM_PIN_BY_ASK[attention.kind]
  return ask?.views.includes(view) ? ask.pin : null
}
