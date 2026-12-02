import { TaskPaymentMethod } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import {
  disputeReasonProblem,
  invoiceAmountText,
  invoiceDraftFor,
  invoiceDraftProblems,
  parseInvoiceAmount,
} from './invoiceForm'

const { Cash, BankTransfer, Card } = TaskPaymentMethod

describe('the invoice form (FE-641)', () => {
  it('is filled in from the booking: the agreed price and the saved methods', () => {
    expect(
      invoiceDraftFor({
        agreedAmount: 85,
        preferred: [BankTransfer, Cash],
        accepted: [Card],
      }),
    ).toEqual({ amount: '85', note: '', paymentMethods: [Cash, BankTransfer] })
  })

  it('falls back to the methods the task accepted, then to Cash', () => {
    expect(
      invoiceDraftFor({ agreedAmount: 61.5, preferred: [], accepted: [Card] }),
    ).toEqual({ amount: '61.50', note: '', paymentMethods: [Card] })
    expect(invoiceDraftFor({ agreedAmount: 40 }).paymentMethods).toEqual([Cash])
  })

  it('starts from the invoice sent when changing it', () => {
    expect(
      invoiceDraftFor({
        agreedAmount: 85,
        preferred: [Cash],
        invoice: {
          amount: 92.25,
          note: 'Two extra hinges.',
          paymentMethods: [Card, Cash],
        },
      }),
    ).toEqual({
      amount: '92.25',
      note: 'Two extra hinges.',
      paymentMethods: [Cash, Card],
    })
  })

  it('writes pounds as typed: whole, or two decimals', () => {
    expect(invoiceAmountText(85)).toBe('85')
    expect(invoiceAmountText(61.5)).toBe('61.50')
    expect(invoiceAmountText(0)).toBe('')
    expect(invoiceAmountText(null)).toBe('')
  })

  it('reads a typed total, forgiving a pound sign and commas', () => {
    expect(parseInvoiceAmount(' £1,250.50 ')).toEqual({ amount: 1250.5 })
    expect(parseInvoiceAmount('85')).toEqual({ amount: 85 })
    expect(parseInvoiceAmount('')).toEqual({ problem: 'amountRequired' })
    for (const bad of ['0', '-5', '12.345', 'abc', '100000.01', '1e3']) {
      expect(parseInvoiceAmount(bad), bad).toEqual({ problem: 'amountInvalid' })
    }
    expect(parseInvoiceAmount('100000')).toEqual({ amount: 100000 })
  })

  it('names one problem per field', () => {
    expect(
      invoiceDraftProblems({ amount: '85', note: '', paymentMethods: [Cash] }),
    ).toEqual({})
    expect(
      invoiceDraftProblems({
        amount: '',
        note: 'x'.repeat(501),
        paymentMethods: [],
      }),
    ).toEqual({
      amount: 'amountRequired',
      paymentMethods: 'methodRequired',
      note: 'noteTooLong',
    })
  })

  it('a dispute needs a reason of at most 500 characters', () => {
    expect(disputeReasonProblem('   ')).toBe('reasonRequired')
    expect(disputeReasonProblem('x'.repeat(501))).toBe('reasonTooLong')
    expect(disputeReasonProblem('The shelf is still loose.')).toBeNull()
  })
})
