/** What a viewer can do with a booking's invoice. */
export type InvoiceActionKind = 'send' | 'paid' | 'dispute'

type InvoiceActionOrder = {
  canSendInvoice: boolean
  canMarkInvoicePaid: boolean
  canDisputeInvoice: boolean
  invoice?: { paidAt?: unknown; dispute?: unknown } | null
}

/**
 * The invoice actions open to the viewer, the main one first (FE-641). The
 * API decides which are open (`canSendInvoice`, `canMarkInvoicePaid`,
 * `canDisputeInvoice`); this only orders them, the same on task detail and in
 * the Messages thread:
 *
 * - No invoice yet: Send invoice.
 * - Invoice sent: Mark as paid, then Change invoice.
 * - Invoice disputed: Send corrected invoice, then Mark as paid.
 * - The customer: Dispute invoice.
 *
 * `canAct` is false while a suspension freezes the booking (BE-108).
 */
export function invoiceActions(
  order: InvoiceActionOrder | null | undefined,
  canAct: boolean,
): InvoiceActionKind[] {
  if (!order || !canAct) return []
  const actions: InvoiceActionKind[] = []
  const disputed = Boolean(order.invoice?.dispute) && !order.invoice?.paidAt
  if (order.canSendInvoice && disputed) actions.push('send')
  if (order.canMarkInvoicePaid) actions.push('paid')
  if (order.canSendInvoice && !disputed) actions.push('send')
  if (order.canDisputeInvoice) actions.push('dispute')
  return actions
}

/** The copy key of the send button: a first invoice, a corrected one, or a change. */
export function invoiceSendLabel(
  order: InvoiceActionOrder | null | undefined,
): 'send' | 'sendCorrected' | 'change' {
  if (!order?.invoice) return 'send'
  return order.invoice.dispute ? 'sendCorrected' : 'change'
}
