import { ThreadAttentionKind } from '@codegen/schema'
import { afterAll, describe, expect, it } from 'vitest'

import type { TaskDetailViewName } from '@/app/(task)/tasks/[slug]/views/types'

import { BOTTOM_PIN_VIEWS, type BottomPinViewName, getBottomPinView } from '.'

const seen = new Set<BottomPinViewName>()
const pin = (kind: ThreadAttentionKind | null, view: TaskDetailViewName) => {
  const result = getBottomPinView({
    attention: kind ? { kind } : null,
    view,
  })
  if (result) seen.add(result)
  return result
}

describe('getBottomPinView', () => {
  it('shows nothing for an ask this build does not know yet, instead of crashing', () => {
    // A kind the API adds after this build.
    const unknown = 'SOMETHING_NEW' as ThreadAttentionKind
    expect(pin(unknown, 'worker.open.notQuoted')).toBeNull()
    expect(pin(unknown, 'owner.booked.ready')).toBeNull()
  })

  it('asks a worker who was asked to quote: Send a quote or Not for me (FE-507)', () => {
    expect(
      pin(ThreadAttentionKind.QuoteInvitation, 'worker.open.notQuoted'),
    ).toBe('bottomPin.quoteInvitation')
  })

  it('hides the invitation once task detail is not the open, not-quoted view', () => {
    const kind = ThreadAttentionKind.QuoteInvitation
    expect(pin(kind, 'worker.open.quoted')).toBeNull()
    expect(pin(kind, 'worker.bookedByOther')).toBeNull()
    expect(pin(kind, 'worker.open.closed')).toBeNull()
    expect(pin(kind, 'visitor.cancelled')).toBeNull()
    expect(pin(kind, 'loading')).toBeNull()
  })

  it('asks you to answer their reschedule request', () => {
    expect(
      pin(
        ThreadAttentionKind.AnswerReschedule,
        'owner.booked.rescheduleByThem',
      ),
    ).toBe('bottomPin.reschedule')
  })

  it('asks you to answer their cancellation request', () => {
    expect(
      pin(ThreadAttentionKind.AnswerCancel, 'worker.booked.cancelByThem'),
    ).toBe('bottomPin.cancel')
  })

  // BE-155, FE-641: the invoice replaces Done, Failed and "conflict".
  it('asks the worker to send their invoice once the booked start has passed', () => {
    expect(pin(ThreadAttentionKind.SendInvoice, 'worker.booked.ready')).toBe(
      'bottomPin.sendInvoice',
    )
    // The customer has nothing to do until there is an invoice.
    expect(
      pin(ThreadAttentionKind.SendInvoice, 'owner.booked.ready'),
    ).toBeNull()
  })

  it('asks the worker to mark a sent invoice paid', () => {
    expect(
      pin(ThreadAttentionKind.MarkInvoicePaid, 'worker.booked.invoiceSent'),
    ).toBe('bottomPin.markPaid')
  })

  it('tells the worker their invoice is disputed', () => {
    expect(
      pin(ThreadAttentionKind.InvoiceDisputed, 'worker.booked.invoiceDisputed'),
    ).toBe('bottomPin.invoiceDisputed')
  })

  it('tells the customer there is an invoice to pay', () => {
    expect(
      pin(ThreadAttentionKind.PayInvoice, 'owner.booked.invoiceSent'),
    ).toBe('bottomPin.payInvoice')
    // Once they dispute it, it waits on the worker.
    expect(
      pin(ThreadAttentionKind.PayInvoice, 'owner.booked.invoiceDisputed'),
    ).toBeNull()
  })

  it('shows nothing for the retired Done, Failed and conflict asks', () => {
    for (const kind of [
      ThreadAttentionKind.MarkDone,
      ThreadAttentionKind.ConfirmDone,
      ThreadAttentionKind.AnswerFailed,
      ThreadAttentionKind.Conflict,
    ]) {
      expect(pin(kind, 'worker.booked.ready'), kind).toBeNull()
      expect(pin(kind, 'owner.booked.ready'), kind).toBeNull()
    }
  })

  it('shows the invoice buttons for every invoice ask', () => {
    for (const name of [
      'bottomPin.sendInvoice',
      'bottomPin.markPaid',
      'bottomPin.invoiceDisputed',
      'bottomPin.payInvoice',
    ] as const) {
      expect(BOTTOM_PIN_VIEWS[name], name).toEqual({
        subline: true,
        controls: 'invoice',
      })
    }
  })

  it('leaves comparing quotes to the quote cards', () => {
    expect(
      pin(ThreadAttentionKind.CompareQuotes, 'owner.open.quotes'),
    ).toBeNull()
  })

  it('stays hidden when nothing needs you', () => {
    expect(pin(null, 'owner.booked.rescheduleByThem')).toBeNull()
  })

  it('hides once task detail shows you answered', () => {
    expect(
      pin(ThreadAttentionKind.SendInvoice, 'worker.booked.invoiceSent'),
    ).toBeNull()
    expect(
      pin(ThreadAttentionKind.MarkInvoicePaid, 'worker.completed'),
    ).toBeNull()
    expect(pin(ThreadAttentionKind.AnswerCancel, 'loading')).toBeNull()
  })

  afterAll(() => {
    expect([...seen].sort()).toEqual(Object.keys(BOTTOM_PIN_VIEWS).sort())
  })
})
