import { describe, expect, it } from 'vitest'

import { invoiceActions, invoiceSendLabel } from './invoiceActions'

const none = {
  canSendInvoice: false,
  canMarkInvoicePaid: false,
  canDisputeInvoice: false,
}

describe('invoiceActions', () => {
  it('offers the worker Send invoice before any invoice', () => {
    const order = { ...none, canSendInvoice: true, invoice: null }
    expect(invoiceActions(order, true)).toEqual(['send'])
    expect(invoiceSendLabel(order)).toBe('send')
  })

  it('puts Mark as paid first once an invoice is sent', () => {
    const order = {
      ...none,
      canSendInvoice: true,
      canMarkInvoicePaid: true,
      invoice: { paidAt: null, dispute: null },
    }
    expect(invoiceActions(order, true)).toEqual(['paid', 'send'])
    expect(invoiceSendLabel(order)).toBe('change')
  })

  it('puts the corrected invoice first when it is disputed', () => {
    const order = {
      ...none,
      canSendInvoice: true,
      canMarkInvoicePaid: true,
      invoice: { paidAt: null, dispute: { reason: 'Too high' } },
    }
    expect(invoiceActions(order, true)).toEqual(['send', 'paid'])
    expect(invoiceSendLabel(order)).toBe('sendCorrected')
  })

  it('offers the customer Dispute only', () => {
    const order = {
      ...none,
      canDisputeInvoice: true,
      invoice: { paidAt: null, dispute: null },
    }
    expect(invoiceActions(order, true)).toEqual(['dispute'])
  })

  it('offers nothing while frozen, with no booking, or when the API offers nothing', () => {
    const order = { ...none, canSendInvoice: true, invoice: null }
    expect(invoiceActions(order, false)).toEqual([])
    expect(invoiceActions(null, true)).toEqual([])
    expect(invoiceActions({ ...none, invoice: null }, true)).toEqual([])
  })
})
