import { OrderStatus } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import type { OrderItem } from '@/utils/orderHelpers'
import { BOOKING_STAGES, bookingFigure, bookingStage } from './bookingProgress'

type StageOrder = Parameters<typeof bookingStage>[0]

/** Local times, as the reader's clock reads them. */
const START = new Date(2026, 11, 24, 14, 0)
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0)

function order(over: Partial<NonNullable<StageOrder>> = {}): StageOrder {
  return {
    status: OrderStatus.Active,
    bookedStart: START.toISOString(),
    invoice: null,
    onTheWay: null,
    ...over,
  }
}

function invoice(over: Record<string, unknown> = {}): OrderItem['invoice'] {
  return {
    amount: 92.5,
    currency: 'GBP',
    sentAt: at(24, 17).toISOString(),
    paidAt: null,
    dispute: null,
    ...over,
  } as unknown as OrderItem['invoice']
}

describe('bookingStage (FE-682)', () => {
  it('has four stages, in the order a job goes through them', () => {
    expect(BOOKING_STAGES).toEqual(['booked', 'jobDay', 'invoiceSent', 'paid'])
  })

  it('is Booked until the booked day, then Job day from its first minute', () => {
    expect(bookingStage(order(), at(23, 23))).toBe('booked')
    expect(bookingStage(order(), at(24, 0))).toBe('jobDay')
    expect(bookingStage(order(), at(24, 15))).toBe('jobDay')
  })

  it('stays Job day after the day has gone, until an invoice is sent', () => {
    expect(bookingStage(order(), at(28, 9))).toBe('jobDay')
  })

  // FE-718: the second stage, not a fifth: it only reads "On the way".
  it('is the second stage once the worker is on the way, on the evening before too', () => {
    const onTheWay = {
      at: at(23, 22).toISOString(),
      minutes: 20,
      dueAt: at(23, 23).toISOString(),
    }
    expect(bookingStage(order({ onTheWay }), at(23, 22))).toBe('jobDay')
    expect(bookingStage(order({ onTheWay }), at(24, 13))).toBe('jobDay')
    const sent = order({ onTheWay, invoice: invoice() })
    expect(bookingStage(sent, at(24, 18))).toBe('invoiceSent')
  })

  it('moves on when the invoice is sent, and again when it is paid', () => {
    const sent = order({ invoice: invoice() })
    expect(bookingStage(sent, at(24, 18))).toBe('invoiceSent')
    const paid = order({
      status: OrderStatus.Completed,
      invoice: invoice({ paidAt: at(25, 9).toISOString() }),
    })
    expect(bookingStage(paid, at(26, 9))).toBe('paid')
  })

  it('does not move for a disputed invoice or a pending request', () => {
    const disputed = order({
      invoice: invoice({ dispute: { reason: 'Too much' } }),
    })
    expect(bookingStage(disputed, at(25, 9))).toBe('invoiceSent')
    for (const status of [
      OrderStatus.Rescheduling,
      OrderStatus.CancelRequested,
    ]) {
      expect(bookingStage(order({ status }), at(20, 9)), status).toBe('booked')
    }
  })

  it('has no bar for no booking, a cancelled one, or one completed before invoices', () => {
    expect(bookingStage(null, at(24, 9))).toBeNull()
    expect(
      bookingStage(
        order({ status: OrderStatus.Cancelled, invoice: invoice() }),
        at(24, 9),
      ),
    ).toBeNull()
    expect(
      bookingStage(order({ status: OrderStatus.Completed }), at(28, 9)),
    ).toBeNull()
  })

  it('reads a booking with no usable date as Booked', () => {
    expect(bookingStage(order({ bookedStart: 'soon' }), at(24, 9))).toBe(
      'booked',
    )
  })
})

describe('bookingFigure', () => {
  it('leads with the booked time, then the total once the invoice is sent', () => {
    expect(bookingFigure(order())).toBe('bookedTime')
    expect(bookingFigure(order({ invoice: invoice() }))).toBe('invoiceTotal')
  })

  it('has none where there is no bar', () => {
    expect(bookingFigure(null)).toBeNull()
    expect(
      bookingFigure(
        order({ status: OrderStatus.Cancelled, invoice: invoice() }),
      ),
    ).toBeNull()
    expect(bookingFigure(order({ status: OrderStatus.Completed }))).toBeNull()
  })
})
