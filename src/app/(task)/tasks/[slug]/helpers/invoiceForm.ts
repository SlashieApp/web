import { TaskPaymentMethod } from '@codegen/schema'

import { orderedPaymentMethods } from '@/app/(task)/helpers/taskPayment/taskPayment'

/**
 * The worker's invoice form (FE-641, API BE-155). The invoice is generated
 * from the booking: the total starts at the agreed price and the payment
 * methods at the worker's saved ones. The API runs the same checks.
 */

export const INVOICE_NOTE_MAX = 500
export const INVOICE_REASON_MAX = 500
/** £100,000: the API's ceiling. */
export const INVOICE_AMOUNT_MAX = 100_000
/** An invoice can be sent this many times on one booking. */
export const INVOICE_MAX_SENDS = 10

export type InvoiceDraft = {
  /** As typed: "85" or "61.50". */
  amount: string
  note: string
  paymentMethods: TaskPaymentMethod[]
}

/** "85" for a whole number of pounds, "61.50" otherwise. */
export function invoiceAmountText(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    return ''
  }
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2)
}

/**
 * What the form opens with. Changing an invoice starts from the one sent.
 * A new one starts from the booking: the agreed price, and the worker's
 * saved payment methods, else the ones the task accepted, else Cash.
 */
export function invoiceDraftFor(input: {
  agreedAmount: number | null | undefined
  invoice?: {
    amount: number
    note?: string | null
    paymentMethods: readonly TaskPaymentMethod[]
  } | null
  preferred?: readonly TaskPaymentMethod[] | null
  accepted?: readonly TaskPaymentMethod[] | null
}): InvoiceDraft {
  if (input.invoice) {
    return {
      amount: invoiceAmountText(input.invoice.amount),
      note: input.invoice.note ?? '',
      paymentMethods: orderedPaymentMethods(input.invoice.paymentMethods),
    }
  }
  const saved = orderedPaymentMethods(input.preferred)
  const fromTask = orderedPaymentMethods(input.accepted)
  return {
    amount: invoiceAmountText(input.agreedAmount),
    note: '',
    paymentMethods:
      saved.length > 0
        ? saved
        : fromTask.length > 0
          ? fromTask
          : [TaskPaymentMethod.Cash],
  }
}

export type InvoiceProblem =
  | 'amountRequired'
  | 'amountInvalid'
  | 'methodRequired'
  | 'noteTooLong'

/**
 * The typed total in pounds: digits with at most two decimals, above 0 and at
 * most £100,000. A leading "£" and thousands commas are forgiven.
 */
export function parseInvoiceAmount(
  text: string,
): { amount: number } | { problem: 'amountRequired' | 'amountInvalid' } {
  const cleaned = text.trim().replace(/^£\s*/, '').replace(/,/g, '')
  if (!cleaned) return { problem: 'amountRequired' }
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return { problem: 'amountInvalid' }
  const amount = Number(cleaned)
  if (!(amount > 0) || amount > INVOICE_AMOUNT_MAX) {
    return { problem: 'amountInvalid' }
  }
  return { amount }
}

/** One problem per field, or none. */
export function invoiceDraftProblems(draft: InvoiceDraft): {
  amount?: 'amountRequired' | 'amountInvalid'
  paymentMethods?: 'methodRequired'
  note?: 'noteTooLong'
} {
  const parsed = parseInvoiceAmount(draft.amount)
  return {
    amount: 'problem' in parsed ? parsed.problem : undefined,
    paymentMethods:
      draft.paymentMethods.length === 0 ? 'methodRequired' : undefined,
    note:
      draft.note.trim().length > INVOICE_NOTE_MAX ? 'noteTooLong' : undefined,
  }
}

export type DisputeProblem = 'reasonRequired' | 'reasonTooLong'

/** The customer's reason: required, at most 500 characters. */
export function disputeReasonProblem(reason: string): DisputeProblem | null {
  const text = reason.trim()
  if (!text) return 'reasonRequired'
  return text.length > INVOICE_REASON_MAX ? 'reasonTooLong' : null
}
