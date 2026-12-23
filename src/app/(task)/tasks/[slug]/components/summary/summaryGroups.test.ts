import { describe, expect, it } from 'vitest'

import { TASK_DETAIL_VIEWS } from '../../views'
import type { TaskDetailViewName, TaskSummaryFact } from '../../views/types'
import {
  SUMMARY_EDITABLE_GROUPS,
  SUMMARY_FACT_GROUP,
  type TaskSummaryFactState,
  summaryFactShown,
  taskSummaryLayout,
} from './summaryGroups'

/** A loaded task with everything to show, seen by someone who is not its poster. */
const FULL: TaskSummaryFactState = {
  loaded: true,
  hasOrder: true,
  hasInvoice: true,
  leadFigure: 'invoiceTotal',
  reviewsOpen: true,
  hasMyQuote: true,
  hasPayment: true,
  hasCategories: true,
  hasDescription: true,
  hasPhotos: true,
  hasPoster: true,
}

/** The same booking before its worker sends an invoice: the time leads it. */
const BOOKED: TaskSummaryFactState = {
  ...FULL,
  hasInvoice: false,
  leadFigure: 'bookedTime',
  reviewsOpen: false,
}

function layout(view: TaskDetailViewName, state: TaskSummaryFactState = FULL) {
  return taskSummaryLayout(TASK_DETAIL_VIEWS[view].facts, (fact) =>
    summaryFactShown(fact, state),
  )
}

function keys(view: TaskDetailViewName, state: TaskSummaryFactState = FULL) {
  return layout(view, state).groups.map((group) => group.key)
}

describe('taskSummaryLayout (FE-638)', () => {
  it('reads Location, Task, When, Budget for the poster of an open task', () => {
    const owner = {
      ...FULL,
      hasOrder: false,
      leadFigure: null,
      hasMyQuote: false,
      hasPoster: false,
    }
    for (const view of [
      'loading',
      'owner.open.noQuotes',
      'owner.open.quotes',
      'owner.cancelled',
    ] as const) {
      expect(keys(view, owner), view).toEqual([
        'location',
        'task',
        'when',
        'budget',
      ])
    }
  })

  it('adds Posted by after Task for everyone else on an open task', () => {
    const open = { ...FULL, hasOrder: false, leadFigure: null }
    for (const view of [
      'worker.open.notQuoted',
      'worker.open.closed',
    ] as const) {
      expect(keys(view, open), view).toEqual([
        'location',
        'task',
        'postedBy',
        'when',
        'budget',
      ])
    }
    // The headline already gives the amount: the money group is Payment.
    for (const view of ['guest.open', 'customer.open'] as const) {
      expect(keys(view, open), view).toEqual([
        'location',
        'task',
        'postedBy',
        'when',
        'payment',
      ])
    }
    // A worker's own quote takes the money group's place.
    expect(keys('worker.open.quoted', open)).toEqual([
      'location',
      'task',
      'postedBy',
      'when',
      'quote',
    ])
  })

  it('keeps categories, description and photos together as Task, in that order', () => {
    expect(layout('visitor.awarded').groups).toEqual([
      { key: 'location', facts: ['location'] },
      { key: 'task', facts: ['categories', 'description', 'photos'] },
      { key: 'postedBy', facts: ['postedBy'] },
    ])
  })

  it('keeps the order a booking lists: people and price swap in', () => {
    expect(keys('owner.booked.beforeStart', BOOKED)).toEqual([
      'otherParty',
      'price',
      'task',
    ])
    expect(keys('worker.booked.ready', BOOKED)).toEqual([
      'location',
      'otherParty',
      'price',
      'task',
    ])
    expect(keys('owner.completed')).toEqual([
      'record',
      'invoice',
      'otherParty',
      'price',
      'schedule',
      'reviews',
      'task',
    ])
    // Their quote first, as before (BE-113).
    expect(keys('worker.bookedByOther')[0]).toBe('quote')
  })

  // FE-682: one large figure over the stage bar, and nothing says it twice.
  it('leads every booking with how far it has got, and leaves its figure out below', () => {
    const booked = (Object.keys(TASK_DETAIL_VIEWS) as TaskDetailViewName[])
      .filter((view) => TASK_DETAIL_VIEWS[view].facts.includes('progress'))
      .sort()
    // Both sides of every booked state, and of a completed one; the worker has
    // two more, to set off and on the way (FE-718).
    expect(booked).toHaveLength(20)
    expect(
      booked.every((view) =>
        /^(owner|worker)\.(booked\.|completed$)/.test(view),
      ),
    ).toBe(true)
    for (const view of booked) {
      // Before the invoice the booked time leads, so there is no Schedule.
      expect(layout(view, BOOKED).lead, view).toContain('progress')
      expect(keys(view, BOOKED), view).not.toContain('schedule')
    }
    // Once the total leads, the time is back in its own group.
    expect(layout('owner.booked.invoiceSent').lead).toEqual(['progress'])
    expect(keys('owner.booked.invoiceSent')).toContain('schedule')
    // A request to cancel can come after the invoice too.
    expect(keys('owner.booked.cancelByThem')).toContain('schedule')
  })

  it('has no bar on a cancelled booking, or on one completed before invoices', () => {
    const none = { ...FULL, hasInvoice: false, leadFigure: null }
    expect(layout('owner.bookingCancelled', none).lead).toEqual([])
    expect(layout('owner.completed', none).lead).toEqual([])
    // Its time is in its own group then.
    expect(keys('owner.completed', none)).toContain('schedule')
  })

  // FE-641: the invoice leads once it is sent, with the agreed price under
  // it to compare; a dispute opens reviews.
  it('leads with the invoice once it is sent, the agreed price right after', () => {
    for (const view of [
      'owner.booked.invoiceSent',
      'worker.booked.invoiceSent',
    ] as const) {
      expect(keys(view), view).toEqual([
        'invoice',
        'price',
        'otherParty',
        'schedule',
        'task',
      ])
    }
    for (const view of [
      'owner.booked.invoiceDisputed',
      'worker.booked.invoiceDisputed',
    ] as const) {
      expect(keys(view), view).toEqual([
        'invoice',
        'price',
        'otherParty',
        'schedule',
        'reviews',
        'task',
      ])
    }
  })

  it('has no Invoice heading on a completed booking that never had one', () => {
    // A booking completed before invoices (two Done marks) has none.
    expect(
      keys('worker.completed', {
        ...FULL,
        hasInvoice: false,
        leadFigure: null,
      }),
    ).toEqual(['record', 'otherParty', 'price', 'schedule', 'reviews', 'task'])
    expect(summaryFactShown('invoice', { ...FULL, loaded: false })).toBe(false)
  })

  it('shows the invoice and the reviews on a cancelled booking only when it has them', () => {
    // A dispute opens reviews, and they stay open if the booking is cancelled.
    expect(keys('owner.bookingCancelled')).toEqual([
      'record',
      'invoice',
      'otherParty',
      'price',
      'reviews',
    ])
    expect(
      keys('owner.bookingCancelled', {
        ...FULL,
        hasInvoice: false,
        reviewsOpen: false,
      }),
    ).toEqual(['record', 'otherParty', 'price'])
  })

  it('keeps a pending request under the headline, out of the groups', () => {
    // The request first, then how far the booking has got (FE-682).
    const drawn = layout('owner.booked.rescheduleByThem', BOOKED)
    expect(drawn.lead).toEqual(['request', 'progress'])
    expect(drawn.groups.map((group) => group.key)).toEqual([
      'otherParty',
      'price',
      'task',
    ])
    // Nothing else leads.
    for (const [fact, group] of Object.entries(SUMMARY_FACT_GROUP)) {
      expect(group == null, fact).toBe(
        fact === 'request' || fact === 'progress',
      )
    }
  })

  it('never leaves a heading over nothing', () => {
    // A task with no categories, description or photos has no Task group.
    const bare = {
      ...FULL,
      hasCategories: false,
      hasDescription: false,
      hasPhotos: false,
    }
    expect(keys('visitor.awarded', bare)).toEqual(['location', 'postedBy'])
    // The poster does not see Posted by; a task with no known method has no Payment.
    expect(
      keys('guest.open', { ...FULL, hasPoster: false, hasPayment: false }),
    ).toEqual(['location', 'task', 'when'])
    // Every view, with nothing to show: only the facts that always draw.
    const empty: TaskSummaryFactState = {
      loaded: true,
      hasOrder: false,
      hasInvoice: false,
      leadFigure: null,
      reviewsOpen: false,
      hasMyQuote: false,
      hasPayment: false,
      hasCategories: false,
      hasDescription: false,
      hasPhotos: false,
      hasPoster: false,
    }
    for (const view of Object.keys(TASK_DETAIL_VIEWS) as TaskDetailViewName[]) {
      for (const group of layout(view, empty).groups) {
        expect(group.facts.length, `${view} ${group.key}`).toBeGreaterThan(0)
        for (const fact of group.facts) {
          expect(['budget', 'preferredTime', 'location'], view).toContain(fact)
        }
      }
    }
  })

  it('shows skeleton lines for categories and the description while loading', () => {
    const loading = {
      ...FULL,
      loaded: false,
      hasCategories: false,
      hasDescription: false,
    }
    expect(summaryFactShown('categories', loading)).toBe(true)
    expect(summaryFactShown('description', loading)).toBe(true)
    expect(summaryFactShown('categories', { ...loading, loaded: true })).toBe(
      false,
    )
    // The other party needs the task as well as the booking.
    expect(summaryFactShown('otherParty', loading)).toBe(false)
  })

  it('puts every fact a view lists somewhere, once', () => {
    for (const view of Object.keys(TASK_DETAIL_VIEWS) as TaskDetailViewName[]) {
      const facts = TASK_DETAIL_VIEWS[view].facts
      const sorted = layout(view)
      const drawn: TaskSummaryFact[] = [
        ...sorted.lead,
        ...sorted.groups.flatMap((group) => group.facts),
      ]
      expect([...drawn].sort(), view).toEqual([...facts].sort())
      const groupKeys = sorted.groups.map((group) => group.key)
      expect(new Set(groupKeys).size, view).toBe(groupKeys.length)
    }
  })

  it('takes any test of what a fact has to show (the app asks each fact for its row)', () => {
    const drawn = taskSummaryLayout(
      ['location', 'categories', 'description', 'photos', 'preferredTime'],
      (fact) => fact !== 'categories' && fact !== 'preferredTime',
    )
    expect(drawn.groups).toEqual([
      { key: 'location', facts: ['location'] },
      { key: 'task', facts: ['description', 'photos'] },
    ])
  })

  it('offers the pencil on the groups Edit task changes, and no others', () => {
    expect(SUMMARY_EDITABLE_GROUPS).toEqual([
      'location',
      'task',
      'when',
      'budget',
    ])
  })
})
