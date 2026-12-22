import { describe, expect, it } from 'vitest'

import { TASK_DETAIL_VIEWS } from '../views'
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

/**
 * A page has one green button (FE-684). The invoice's own buttons are outlined
 * on the task page because its main button already does the first of them.
 */
describe('the invoice on the task page', () => {
  it('has the main button do what the invoice asks of the worker first', () => {
    const waiting = {
      ...none,
      canSendInvoice: true,
      canMarkInvoicePaid: true,
    }
    const sent = { ...waiting, invoice: { paidAt: null, dispute: null } }
    expect(invoiceActions(sent, true)[0]).toBe('paid')
    expect(TASK_DETAIL_VIEWS['worker.booked.invoiceSent'].primaryAction).toBe(
      'markPaid',
    )
    const disputed = {
      ...waiting,
      invoice: { paidAt: null, dispute: { reason: 'Too high' } },
    }
    expect(invoiceActions(disputed, true)[0]).toBe('send')
    expect(
      TASK_DETAIL_VIEWS['worker.booked.invoiceDisputed'].primaryAction,
    ).toBe('sendInvoice')
  })

  it('always has a main button beside an invoice', () => {
    const views = Object.entries(TASK_DETAIL_VIEWS).filter(([, view]) =>
      view.facts.includes('invoice'),
    )
    expect(views.length).toBeGreaterThan(0)
    for (const [name, view] of views) {
      expect(view.primaryAction, name).not.toBeNull()
    }
  })
})
