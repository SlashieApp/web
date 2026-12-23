import { describe, expect, it } from 'vitest'

import { TASK_DETAIL_VIEWS } from '../views'
import type { TaskDetailViewName } from '../views/types'
import { availableActions } from './taskDetailActions'

const none = {
  showOrderActions: false,
  canMarkOnTheWay: false,
  canWithdrawQuote: false,
}
const booking = { ...none, showOrderActions: true }
const withdrawable = { ...none, canWithdrawQuote: true }

// BE-116: once someone else is booked, or the booking ended, the worker's
// quote is still pending and can be withdrawn; the owner isn't told.
const NOT_ON_THE_BOOKING: TaskDetailViewName[] = [
  'worker.bookedByOther',
  'worker.completedByOther',
  'worker.otherBookingEnded',
]

describe('availableActions', () => {
  it('offers Withdraw quote on all three views for a worker whose quote is pending', () => {
    for (const view of NOT_ON_THE_BOOKING) {
      expect(availableActions(view, withdrawable), view).toEqual([
        'withdrawQuote',
      ])
    }
  })

  it('offers it only when the API would allow it (a suspended task, or no pending quote, is not)', () => {
    for (const view of NOT_ON_THE_BOOKING) {
      expect(availableActions(view, none), view).toEqual([])
      // Booking actions don't unlock it: there is no booking.
      expect(availableActions(view, booking), view).toEqual([])
    }
  })

  it('offers no Withdraw quote on any other view, whatever the viewer can do', () => {
    for (const view of Object.keys(TASK_DETAIL_VIEWS) as TaskDetailViewName[]) {
      if (NOT_ON_THE_BOOKING.includes(view)) continue
      expect(availableActions(view, withdrawable), view).not.toContain(
        'withdrawQuote',
      )
    }
  })

  it('keeps the booking actions while the booking is live, and only Report once it is frozen', () => {
    expect(availableActions('owner.booked.beforeStart', booking)).toEqual(
      TASK_DETAIL_VIEWS['owner.booked.beforeStart'].actions,
    )
    expect(availableActions('owner.booked.invoiceSent', booking)).toEqual([
      'cancelBooking',
      'reportOtherParty',
    ])
    expect(availableActions('owner.booked.invoiceSent', none)).toEqual([
      'reportOtherParty',
    ])
    expect(availableActions('owner.booked.beforeStart', none)).toEqual([])
  })

  it('offers nothing on a view with no actions', () => {
    expect(availableActions('visitor.awarded', withdrawable)).toEqual([])
    expect(availableActions('loading', booking)).toEqual([])
  })

  // FE-641: Done and Failed are gone. After the booked time either side can
  // ask to cancel, and the customer can always report the worker.
  it('lets both sides ask to cancel once the booked time has started', () => {
    for (const view of [
      'owner.booked.ready',
      'owner.booked.invoiceSent',
      'owner.booked.invoiceDisputed',
      'worker.booked.ready',
      'worker.booked.invoiceSent',
      'worker.booked.invoiceDisputed',
    ] as const) {
      expect(availableActions(view, booking), view).toContain('cancelBooking')
      expect(availableActions(view, none), view).not.toContain('cancelBooking')
    }
  })

  // FE-718: before the start it is the main button; once said, it is gone.
  it("lists I'm on my way first from the start of the job, only while it can be said", () => {
    const canSayIt = { ...booking, canMarkOnTheWay: true }
    expect(availableActions('worker.booked.ready', canSayIt)).toEqual([
      'onMyWay',
      'cancelBooking',
    ])
    expect(availableActions('worker.booked.ready', booking)).toEqual([
      'cancelBooking',
    ])
    for (const view of Object.keys(TASK_DETAIL_VIEWS) as TaskDetailViewName[]) {
      if (view === 'worker.booked.ready') continue
      expect(availableActions(view, canSayIt), view).not.toContain('onMyWay')
    }
  })

  it('always lets the customer report the worker once there can be an invoice', () => {
    for (const view of [
      'owner.booked.ready',
      'owner.booked.invoiceSent',
      'owner.booked.invoiceDisputed',
    ] as const) {
      expect(availableActions(view, none), view).toEqual(['reportOtherParty'])
    }
  })
})
