import { QuoteStatus, TaskBookingStatus } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import {
  type TaskDetailViewOrder,
  type TaskDetailViewTask,
  getTaskDetailView,
  liveQuoteCount,
} from './getTaskDetailView'
import { TASK_DETAIL_VIEWS } from './index'
import type { TaskDetailViewName } from './types'

const OWNER = { userId: 'owner', hasWorkerProfile: false }
const WORKER = { userId: 'worker', hasWorkerProfile: true }
const OTHER_WORKER = { userId: 'other', hasWorkerProfile: true }
const CUSTOMER = { userId: 'customer', hasWorkerProfile: false }
const NOW = new Date('2026-10-15T12:00:00Z')
const BEFORE = '2026-10-16T09:00:00Z'
const AFTER = '2026-10-15T09:00:00Z'

function task(
  status: string,
  quotes: TaskDetailViewTask['quotes'] = [],
  bookingStatus: string = TaskBookingStatus.None,
): TaskDetailViewTask {
  return { status, bookingStatus, posterId: 'owner', quotes }
}

function order(over: Partial<TaskDetailViewOrder> = {}): TaskDetailViewOrder {
  return {
    status: 'ACTIVE',
    workerUserId: 'worker',
    bookedStart: BEFORE,
    invoice: null,
    pendingRequest: null,
    ...over,
  }
}

const sent = { paidAt: null, dispute: null }
const disputed = { paidAt: null, dispute: { reason: 'Too high' } }
const awarded = task(
  'AWARDED',
  [{ workerUserId: 'worker', status: 'ACCEPTED' }],
  TaskBookingStatus.Booked,
)
const seen = new Set<TaskDetailViewName>()

function expectView(
  name: TaskDetailViewName,
  ...args: Parameters<typeof getTaskDetailView>
) {
  seen.add(name)
  expect(getTaskDetailView(...args)).toBe(name)
}

describe('getTaskDetailView', () => {
  it('shows a skeleton until the task has loaded', () => {
    expectView('loading', null, null, OWNER, NOW)
  })

  describe('owner', () => {
    it("owner of an open task with no live quotes sees 'reaching workers'", () => {
      expectView(
        'owner.open.noQuotes',
        task('OPEN', [{ workerUserId: 'w1', status: QuoteStatus.Closed }]),
        null,
        OWNER,
        NOW,
      )
    })
    it('owner with a pending quote sees the compare-and-accept view', () => {
      expectView(
        'owner.open.quotes',
        task('OPEN', [{ workerUserId: 'w1', status: 'PENDING' }]),
        null,
        OWNER,
        NOW,
      )
    })
    it("owner sees 'Worker booked' before the start time", () => {
      expectView('owner.booked.beforeStart', awarded, order(), OWNER, NOW)
    })
    it('owner waits for the invoice once the start time passes', () => {
      expectView(
        'owner.booked.ready',
        awarded,
        order({ bookedStart: AFTER }),
        OWNER,
        NOW,
      )
    })
    it('owner sees that an invoice is sent and not yet paid', () => {
      expectView(
        'owner.booked.invoiceSent',
        awarded,
        order({ bookedStart: AFTER, invoice: sent }),
        OWNER,
        NOW,
      )
    })
    it('owner sees that the invoice is disputed', () => {
      expectView(
        'owner.booked.invoiceDisputed',
        awarded,
        order({ bookedStart: AFTER, invoice: disputed }),
        OWNER,
        NOW,
      )
    })
    // Done, Failed and "conflict" are retired (BE-155): a booking still stored
    // in CONFLICT waits for an invoice like any other past its start.
    it('owner of a booking still stored in conflict sees it waiting for an invoice', () => {
      expectView(
        'owner.booked.ready',
        awarded,
        order({ status: 'CONFLICT', bookedStart: AFTER }),
        OWNER,
        NOW,
      )
    })
    it('a request on a booking with an invoice comes before the invoice for the owner', () => {
      expectView(
        'owner.booked.cancelByThem',
        awarded,
        order({
          status: 'CANCEL_REQUESTED',
          bookedStart: AFTER,
          invoice: sent,
          pendingRequest: { kind: 'CANCEL', requestedByUserId: 'worker' },
        }),
        OWNER,
        NOW,
      )
    })
    it('owner who asked to reschedule waits for the worker', () => {
      expectView(
        'owner.booked.rescheduleByMe',
        awarded,
        order({
          status: 'RESCHEDULING',
          pendingRequest: { kind: 'RESCHEDULE', requestedByUserId: 'owner' },
        }),
        OWNER,
        NOW,
      )
    })
    it('owner is asked to answer a reschedule from the worker', () => {
      expectView(
        'owner.booked.rescheduleByThem',
        awarded,
        order({
          status: 'RESCHEDULING',
          pendingRequest: { kind: 'RESCHEDULE', requestedByUserId: 'worker' },
        }),
        OWNER,
        NOW,
      )
    })
    it('owner who asked to cancel waits for the worker', () => {
      expectView(
        'owner.booked.cancelByMe',
        awarded,
        order({
          status: 'CANCEL_REQUESTED',
          pendingRequest: { kind: 'CANCEL', requestedByUserId: 'owner' },
        }),
        OWNER,
        NOW,
      )
    })
    it('owner is asked to answer a cancel request on a booking still stored in conflict', () => {
      expectView(
        'owner.booked.cancelByThem',
        awarded,
        order({
          status: 'CONFLICT',
          pendingRequest: { kind: 'CANCEL', requestedByUserId: 'worker' },
        }),
        OWNER,
        NOW,
      )
    })
    it("owner of a completed booking sees 'Job complete'", () => {
      expectView(
        'owner.completed',
        awarded,
        order({ status: 'COMPLETED', invoice: { paidAt: AFTER } }),
        OWNER,
        NOW,
      )
    })
    it("owner of a cancelled booking sees 'Booking cancelled', not 'Worker booked'", () => {
      expectView(
        'owner.bookingCancelled',
        awarded,
        order({ status: 'CANCELLED' }),
        OWNER,
        NOW,
      )
    })
    it('owner of a cancelled task is offered to post it again', () => {
      expectView('owner.cancelled', task('CANCELLED'), null, OWNER, NOW)
    })
  })

  describe('booked worker', () => {
    it("booked worker sees 'You are booked' before the start time", () => {
      expectView('worker.booked.beforeStart', awarded, order(), WORKER, NOW)
    })
    // FE-718: the API says when (`canMarkOnTheWay`), and holds the mark.
    it("booked worker who may say they have set off is asked to, and then sees 'You're on the way'", () => {
      const canSayIt = { ...WORKER, canMarkOnTheWay: true }
      expectView('worker.booked.setOff', awarded, order(), canSayIt, NOW)
      const said = order({ onTheWay: { minutes: 20 } })
      expectView('worker.booked.onTheWay', awarded, said, WORKER, NOW)
      // Over: the same as before they could say it.
      expectView('worker.booked.beforeStart', awarded, order(), WORKER, NOW)
    })
    it('from the start of the job it is the invoice, whether they said it or not', () => {
      const started = { bookedStart: AFTER }
      const canSayIt = { ...WORKER, canMarkOnTheWay: true }
      expectView('worker.booked.ready', awarded, order(started), canSayIt, NOW)
      const said = order({ ...started, onTheWay: { minutes: null } })
      expectView('worker.booked.ready', awarded, said, WORKER, NOW)
    })
    it('a request, an invoice and an ended booking win over being on the way', () => {
      const onTheWay = { minutes: 20 }
      const viewer = { ...WORKER, canMarkOnTheWay: true }
      const moving = order({
        onTheWay,
        status: 'RESCHEDULING',
        pendingRequest: { kind: 'RESCHEDULE', requestedByUserId: 'owner' },
      })
      expectView('worker.booked.rescheduleByThem', awarded, moving, viewer, NOW)
      const invoiced = order({ onTheWay, invoice: sent })
      expectView('worker.booked.invoiceSent', awarded, invoiced, viewer, NOW)
      const ended = order({ onTheWay, status: 'CANCELLED' })
      expectView('worker.bookingCancelled', awarded, ended, viewer, NOW)
    })
    it("the owner's view keeps its name while the worker is on the way: only its words change", () => {
      const onTheWay = { minutes: 20 }
      const viewer = { ...OWNER, canMarkOnTheWay: true }
      expectView(
        'owner.booked.beforeStart',
        awarded,
        order({ onTheWay }),
        viewer,
        NOW,
      )
      expectView(
        'owner.booked.ready',
        awarded,
        order({ onTheWay, bookedStart: AFTER }),
        viewer,
        NOW,
      )
    })
    it('booked worker is asked to send their invoice once the start time passes', () => {
      expectView(
        'worker.booked.ready',
        awarded,
        order({ bookedStart: AFTER }),
        WORKER,
        NOW,
      )
    })
    it('booked worker sees that an invoice is sent and not yet paid', () => {
      expectView(
        'worker.booked.invoiceSent',
        awarded,
        order({ bookedStart: AFTER, invoice: sent }),
        WORKER,
        NOW,
      )
    })
    it('booked worker sees that the invoice is disputed', () => {
      expectView(
        'worker.booked.invoiceDisputed',
        awarded,
        order({ bookedStart: AFTER, invoice: disputed }),
        WORKER,
        NOW,
      )
    })
    // Done, Failed and "conflict" are retired (BE-155): a booking still stored
    // in CONFLICT waits for an invoice like any other past its start.
    it('booked worker of a booking still stored in conflict sees it waiting for an invoice', () => {
      expectView(
        'worker.booked.ready',
        awarded,
        order({ status: 'CONFLICT', bookedStart: AFTER }),
        WORKER,
        NOW,
      )
    })
    it('a request on a booking with an invoice comes before the invoice for the booked worker', () => {
      expectView(
        'worker.booked.cancelByThem',
        awarded,
        order({
          status: 'CANCEL_REQUESTED',
          bookedStart: AFTER,
          invoice: sent,
          pendingRequest: { kind: 'CANCEL', requestedByUserId: 'owner' },
        }),
        WORKER,
        NOW,
      )
    })
    it('booked worker who asked to reschedule waits for the owner', () => {
      expectView(
        'worker.booked.rescheduleByMe',
        awarded,
        order({
          status: 'RESCHEDULING',
          pendingRequest: { kind: 'RESCHEDULE', requestedByUserId: 'worker' },
        }),
        WORKER,
        NOW,
      )
    })
    it('booked worker is asked to answer a reschedule from the owner', () => {
      expectView(
        'worker.booked.rescheduleByThem',
        awarded,
        order({
          status: 'RESCHEDULING',
          pendingRequest: { kind: 'RESCHEDULE', requestedByUserId: 'owner' },
        }),
        WORKER,
        NOW,
      )
    })
    it('booked worker who asked to cancel waits for the owner', () => {
      expectView(
        'worker.booked.cancelByMe',
        awarded,
        order({
          status: 'CANCEL_REQUESTED',
          pendingRequest: { kind: 'CANCEL', requestedByUserId: 'worker' },
        }),
        WORKER,
        NOW,
      )
    })
    it('booked worker is asked to answer a cancel request from the owner', () => {
      expectView(
        'worker.booked.cancelByThem',
        awarded,
        order({
          status: 'CANCEL_REQUESTED',
          pendingRequest: { kind: 'CANCEL', requestedByUserId: 'owner' },
        }),
        WORKER,
        NOW,
      )
    })
    it("booked worker of a completed booking sees 'Job complete'", () => {
      expectView(
        'worker.completed',
        awarded,
        order({ status: 'COMPLETED' }),
        WORKER,
        NOW,
      )
    })
    it("booked worker of a cancelled booking sees 'Booking cancelled', not 'Worker booked'", () => {
      expectView(
        'worker.bookingCancelled',
        awarded,
        order({ status: 'CANCELLED' }),
        WORKER,
        NOW,
      )
    })
  })

  describe('everyone else', () => {
    it('worker who has not quoted (or withdrew) can send a quote', () => {
      expectView(
        'worker.open.notQuoted',
        task('OPEN', [{ workerUserId: 'w1', status: 'PENDING' }]),
        null,
        WORKER,
        NOW,
      )
    })
    it("worker with a pending quote sees 'Quote sent'", () => {
      expectView(
        'worker.open.quoted',
        task('OPEN', [{ workerUserId: 'worker', status: 'PENDING' }]),
        null,
        WORKER,
        NOW,
      )
    })
    it('worker whose quote was withdrawn, or has a status this build does not know, can quote again', () => {
      for (const status of [QuoteStatus.Withdrawn, 'A_STATUS_FOR_LATER']) {
        expectView(
          'worker.open.notQuoted',
          task('OPEN', [{ workerUserId: 'worker', status }]),
          null,
          WORKER,
          NOW,
        )
      }
    })
    // BE-113: the booked worker's quote closes when the booking ends early
    // and the owner reopens the task. It never comes back; a new one can.
    it("worker whose quote closed sees 'Quote closed' and can send a new one", () => {
      expectView(
        'worker.open.closed',
        task('OPEN', [{ workerUserId: 'worker', status: QuoteStatus.Closed }]),
        null,
        WORKER,
        NOW,
      )
      expect(TASK_DETAIL_VIEWS['worker.open.closed'].primaryAction).toBe(
        'sendQuote',
      )
    })
    // BE-113: the other quotes stay PENDING once someone is booked, and the
    // API sends a non-owner only their own on a task that isn't open.
    describe('a quote that stayed pending while someone else is booked', () => {
      const pending = [{ workerUserId: 'worker', status: QuoteStatus.Pending }]
      it("reads 'Booked by someone else' while the booking is on", () => {
        expectView(
          'worker.bookedByOther',
          task('AWARDED', pending, TaskBookingStatus.Booked),
          null,
          WORKER,
          NOW,
        )
      })
      it("reads 'Task completed' once that booking is complete", () => {
        expectView(
          'worker.completedByOther',
          task('AWARDED', pending, TaskBookingStatus.Completed),
          null,
          WORKER,
          NOW,
        )
      })
      // BE-116: the booking was cancelled and the
      // task stays AWARDED, with no booking, until the owner reopens it.
      it("reads 'Booking cancelled' once the booking ended and the task isn't reopened", () => {
        expectView(
          'worker.otherBookingEnded',
          task('AWARDED', pending, TaskBookingStatus.None),
          null,
          WORKER,
          NOW,
        )
      })
      it('reads the plain booked summary for a status it does not expect', () => {
        expectView(
          'visitor.awarded',
          task('AWARDED', pending, 'A_STATUS_FOR_LATER'),
          null,
          WORKER,
          NOW,
        )
      })
      it('offers Withdraw quote and Browse other tasks, and nothing else, on all three', () => {
        for (const name of [
          'worker.bookedByOther',
          'worker.completedByOther',
          'worker.otherBookingEnded',
        ] as const) {
          expect(TASK_DETAIL_VIEWS[name].actions, name).toEqual([
            'withdrawQuote',
          ])
          expect(TASK_DETAIL_VIEWS[name].primaryAction, name).toBe(
            'browseTasks',
          )
        }
      })
      it("shows 'Booking cancelled' like the booking-cancelled views, with its own sub-line", () => {
        const view = TASK_DETAIL_VIEWS['worker.otherBookingEnded']
        expect(view.pill).toBe('CANCELLED')
        expect(view.headline).toBe(
          TASK_DETAIL_VIEWS['worker.bookingCancelled'].headline,
        )
        expect(view.subline).toBe('otherBookingEndedSubline')
        // The facts of worker.bookedByOther, their quote first.
        expect(view.facts).toEqual(
          TASK_DETAIL_VIEWS['worker.bookedByOther'].facts,
        )
        expect(view.facts[0]).toBe('myQuote')
      })
      it('does not offer Withdraw quote on any other view', () => {
        const withWithdraw = Object.entries(TASK_DETAIL_VIEWS)
          .filter(([, view]) => view.actions?.includes('withdrawQuote'))
          .map(([name]) => name)
          .sort()
        expect(withWithdraw).toEqual([
          'worker.bookedByOther',
          'worker.completedByOther',
          'worker.otherBookingEnded',
        ])
      })
    })
    it("worker whose quote is over sees the plain 'Worker booked' or 'Task completed'", () => {
      for (const status of [
        QuoteStatus.Closed,
        QuoteStatus.Withdrawn,
        'A_STATUS_FOR_LATER',
      ]) {
        const mine = [{ workerUserId: 'worker', status }]
        expectView(
          'visitor.awarded',
          task('AWARDED', mine, TaskBookingStatus.Booked),
          null,
          WORKER,
          NOW,
        )
        expectView(
          'visitor.completed',
          task('AWARDED', mine, TaskBookingStatus.Completed),
          null,
          WORKER,
          NOW,
        )
        // Booking over, task not reopened: only a pending quote reads it.
        expectView(
          'visitor.awarded',
          task('AWARDED', mine, TaskBookingStatus.None),
          null,
          WORKER,
          NOW,
        )
      }
    })
    it("anyone without a pending quote on a task whose booking ended still sees 'Worker booked'", () => {
      const ended = task('AWARDED', [], TaskBookingStatus.None)
      for (const viewer of [null, CUSTOMER, OTHER_WORKER, OWNER]) {
        expectView('visitor.awarded', ended, null, viewer, NOW)
      }
    })
    it('signed-in customer without a worker profile is asked to become a worker', () => {
      expectView('customer.open', task('OPEN'), null, CUSTOMER, NOW)
    })
    it('guest is asked to sign in, not to become a worker', () => {
      expectView('guest.open', task('OPEN'), null, null, NOW)
    })
    it("anyone else on a booked task sees 'Worker booked'", () => {
      for (const viewer of [null, CUSTOMER, OTHER_WORKER]) {
        expectView('visitor.awarded', awarded, null, viewer, NOW)
      }
    })
    it("anyone else on a task whose job is complete sees 'Task completed'", () => {
      const completed = task('AWARDED', [], TaskBookingStatus.Completed)
      for (const viewer of [null, CUSTOMER, OTHER_WORKER]) {
        expectView('visitor.completed', completed, null, viewer, NOW)
      }
    })
    it("the owner with no order loaded reads the task's booking, never a worker's view", () => {
      expectView('visitor.awarded', awarded, null, OWNER, NOW)
      expectView(
        'visitor.completed',
        task('AWARDED', [], TaskBookingStatus.Completed),
        null,
        OWNER,
        NOW,
      )
    })
    it('anyone but the owner sees a cancelled task as cancelled', () => {
      expectView(
        'visitor.cancelled',
        task('CANCELLED', [{ workerUserId: 'worker', status: 'PENDING' }]),
        null,
        WORKER,
        NOW,
      )
    })
  })

  it('has a test for every view in the registry', () => {
    expect([...seen].sort()).toEqual(Object.keys(TASK_DETAIL_VIEWS).sort())
  })
})

describe('liveQuoteCount', () => {
  it('counts pending quotes only', () => {
    expect(
      liveQuoteCount([
        { status: QuoteStatus.Pending },
        { status: QuoteStatus.Closed },
        { status: QuoteStatus.Withdrawn },
        { status: QuoteStatus.Pending },
      ]),
    ).toBe(2)
  })
})
