import { TaskStatus, ThreadAttentionKind } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import { getPendingPin } from './getPendingPin'

const thread = (
  poster: 'me' | 'them',
  status: TaskStatus,
  kind?: ThreadAttentionKind,
  count: number | null = null,
) => ({
  task: { id: 't', title: 'Task', status, poster: { id: poster } },
  attention: kind ? { kind, count } : null,
})
const pending = (...args: Parameters<typeof thread>) =>
  getPendingPin(thread(...args), 'me')

describe('getPendingPin', () => {
  it('is a booking while nothing is known of the thread', () => {
    expect(getPendingPin(undefined, 'me')).toEqual({
      kind: 'booking',
      needs: null,
    })
  })

  it('has a row for each quote to compare', () => {
    expect(
      pending('me', TaskStatus.Open, ThreadAttentionKind.CompareQuotes, 3),
    ).toEqual({ kind: 'quotes', count: 3 })
  })

  it('is the worker’s own quote on an open task', () => {
    expect(pending('them', TaskStatus.Open)).toEqual({ kind: 'myQuote' })
  })

  it('is nothing before there is a quote', () => {
    expect(pending('me', TaskStatus.Open)).toBeNull()
    expect(
      pending('them', TaskStatus.Open, ThreadAttentionKind.QuoteInvitation),
    ).toBeNull()
  })

  it('has a second line on a booking that needs the viewer, in their own words', () => {
    const ask = ThreadAttentionKind.AnswerReschedule
    expect(pending('me', TaskStatus.Awarded, ask)).toEqual({
      kind: 'booking',
      needs: 'owner.booked.rescheduleByThem',
    })
    expect(pending('them', TaskStatus.Awarded, ask)).toEqual({
      kind: 'booking',
      needs: 'worker.booked.rescheduleByThem',
    })
  })

  it('is one line on any other booking, and once the task is over', () => {
    const booking = { kind: 'booking', needs: null }
    expect(pending('me', TaskStatus.Awarded)).toEqual(booking)
    // An ask this build has no words for.
    expect(
      pending('me', TaskStatus.Awarded, ThreadAttentionKind.ConfirmDone),
    ).toEqual(booking)
    expect(pending('me', TaskStatus.Cancelled)).toEqual({ kind: 'status' })
  })
})
