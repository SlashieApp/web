import { Currency, OrderRequestKind, OrderStatus } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import bag from '@/app/(task)/tasks/[slug]/i11n.json'

import type { OrderItem } from './orderHelpers'
import {
  cancelRequestLapses,
  formatOrderInvoiceTotal,
  orderBookedDatetime,
  orderCloseView,
  orderInvoiceState,
  orderRequestView,
  orderTimelineSteps,
} from './orderHelpers'

function order(overrides: Partial<OrderItem>): OrderItem {
  return {
    status: OrderStatus.Active,
    createdAt: '2026-06-01T09:00:00.000Z',
    bookedStart: '2026-06-05T09:00:00.000Z',
    closedAt: null,
    pendingRequest: null,
    invoice: null,
    ...overrides,
  } as OrderItem
}

describe('orderTimelineSteps', () => {
  it('marks the timeline finished when the order is COMPLETED', () => {
    const steps = orderTimelineSteps(
      order({
        status: OrderStatus.Completed,
        closedAt: '2026-06-05T16:00:00.000Z',
      }),
    )
    expect(steps.find((step) => step.key === 'closed')).toMatchObject({
      done: true,
      current: true,
    })
    expect(steps.find((step) => step.key === 'booked')?.done).toBe(true)
  })

  it('keeps the booking current while the job is live', () => {
    const steps = orderTimelineSteps(
      order({ status: OrderStatus.Rescheduling }),
    )
    expect(steps.find((step) => step.key === 'booked')?.current).toBe(true)
    expect(steps.find((step) => step.key === 'closed')?.done).toBe(false)
  })

  // "Conflict" is retired (BE-155): a booking still stored in it is live.
  it('reads a booking still stored in conflict as a live booking', () => {
    const steps = orderTimelineSteps(order({ status: OrderStatus.Conflict }))
    expect(steps.map((step) => step.key)).toEqual([
      'created',
      'booked',
      'closed',
    ])
    expect(steps.find((step) => step.key === 'booked')?.current).toBe(true)
  })

  // "Order" is the code's word, never the reader's (FE-675).
  it('has words for every step, in both languages, and none says order', () => {
    const read = (status: OrderStatus, copy: typeof bag.en.order.steps) =>
      orderTimelineSteps(order({ status })).map((step) => copy[step.key])
    expect(read(OrderStatus.Completed, bag.en.order.steps)).toEqual([
      'Quote accepted',
      'Booked',
      'Job completed',
    ])
    expect(read(OrderStatus.Cancelled, bag.en.order.steps)).toContain(
      'Booking cancelled',
    )
    for (const words of [
      ...read(OrderStatus.Completed, bag.zh_hk.order.steps),
      ...read(OrderStatus.Cancelled, bag.zh_hk.order.steps),
    ]) {
      expect(words).not.toMatch(/訂單|[A-Za-z]/)
    }
  })
})

describe('orderCloseView', () => {
  const before = new Date('2026-06-05T08:59:00.000Z')
  const after = new Date('2026-06-05T09:00:00.000Z')

  it('says whether the booked time has started', () => {
    expect(orderCloseView(order({}), before).started).toBe(false)
    expect(orderCloseView(order({}), after).started).toBe(true)
    expect(orderCloseView(order({}), after).startsAt?.toISOString()).toBe(
      '2026-06-05T09:00:00.000Z',
    )
  })

  it('counts a booking still stored in conflict, and not one with a request waiting', () => {
    expect(
      orderCloseView(order({ status: OrderStatus.Conflict }), after).started,
    ).toBe(true)
    expect(
      orderCloseView(order({ status: OrderStatus.CancelRequested }), after)
        .started,
    ).toBe(false)
  })
})

describe('orderInvoiceState', () => {
  const invoice = {
    amount: 110,
    currency: Currency.Gbp,
    note: null,
    paymentMethods: [],
    number: 1,
    sentAt: '2026-06-05T12:00:00.000Z',
    paidAt: null,
    dispute: null,
  }

  it('is null until the worker sends an invoice', () => {
    expect(orderInvoiceState(order({}))).toBeNull()
    expect(orderInvoiceState(null)).toBeNull()
    expect(formatOrderInvoiceTotal(order({}))).toBe('')
  })

  it('reads sent, disputed and paid, and paid wins over a dispute', () => {
    const dispute = { reason: 'Too high', at: '2026-06-05T13:00:00.000Z' }
    const paidAt = '2026-06-06T09:00:00.000Z'
    expect(orderInvoiceState(order({ invoice }))).toBe('sent')
    expect(orderInvoiceState(order({ invoice: { ...invoice, dispute } }))).toBe(
      'disputed',
    )
    expect(orderInvoiceState(order({ invoice: { ...invoice, paidAt } }))).toBe(
      'paid',
    )
    expect(
      orderInvoiceState(order({ invoice: { ...invoice, paidAt, dispute } })),
    ).toBe('paid')
  })

  it('formats the invoice total in pounds, to the penny and never rounded', () => {
    const total = (amount: number) =>
      formatOrderInvoiceTotal(order({ invoice: { ...invoice, amount } }))
    expect(total(110)).toBe('£110')
    expect(total(61.5)).toBe('£61.50')
    expect(total(84.99)).toBe('£84.99')
    expect(total(1250.5)).toBe('£1,250.50')
    expect(total(0.3)).toBe('£0.30')
  })
})

describe('orderRequestView', () => {
  it('tells the requester from the party who must answer', () => {
    const o = order({
      pendingRequest: {
        kind: OrderRequestKind.Cancel,
        requestedByUserId: 'me',
        requestedAt: '2026-06-02T09:00:00.000Z',
        proposedSlots: [],
      },
    })
    expect(orderRequestView(o, 'me')).toMatchObject({
      kind: 'CANCEL',
      mine: true,
    })
    expect(orderRequestView(o, 'other')?.mine).toBe(false)
    expect(orderRequestView(order({}), 'me')).toBeNull()
  })
})

describe('cancelRequestLapses', () => {
  const asked = (requestedAt: string, status = OrderStatus.CancelRequested) =>
    order({
      status,
      pendingRequest: {
        kind: OrderRequestKind.Cancel,
        requestedByUserId: 'me',
        requestedAt,
        proposedSlots: [],
      },
    })

  it('lapses a request made before the booked time', () => {
    expect(cancelRequestLapses(asked('2026-06-04T09:00:00.000Z'), false)).toBe(
      true,
    )
  })

  // FE-641: after the booked time a cancellation is how a job that did not
  // happen is closed, so it waits for its answer.
  it('does not lapse a request made after the booked time', () => {
    expect(cancelRequestLapses(asked('2026-06-05T10:00:00.000Z'), false)).toBe(
      false,
    )
  })

  it('says nothing while frozen, with no request, or in the retired conflict status', () => {
    expect(cancelRequestLapses(asked('2026-06-04T09:00:00.000Z'), true)).toBe(
      false,
    )
    expect(cancelRequestLapses(order({}), false)).toBe(false)
    expect(
      cancelRequestLapses(
        asked('2026-06-04T09:00:00.000Z', OrderStatus.Conflict),
        false,
      ),
    ).toBe(false)
  })
})

describe('orderBookedDatetime', () => {
  it('turns the booked instant into a local exact schedule', () => {
    const local = new Date('2026-06-05T09:00:00.000Z')
    const dt = orderBookedDatetime({ bookedStart: local.toISOString() })
    expect(dt?.type).toBe('EXACT')
    expect(new Date(`${dt?.date}T${dt?.time}`).getTime()).toBe(local.getTime())
  })
})
