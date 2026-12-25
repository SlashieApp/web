import { describe, expect, it } from 'vitest'

import { type TimelineTail, tailMove } from './timelineTail'

const tail = (over: Partial<TimelineTail> = {}): TimelineTail => ({
  threadId: 't1',
  newestId: 'm1',
  newestIsMine: false,
  unsentIds: [],
  ...over,
})

describe('tailMove', () => {
  it('opens a conversation at its newest item, once there is one', () => {
    expect(tailMove(null, tail(), false)).toBe('end')
    const empty = tail({ newestId: undefined })
    expect(tailMove(null, empty, true)).toBe('stay')
    expect(tailMove(empty, tail(), false)).toBe('end')
  })

  it('opens another conversation at its end too', () => {
    expect(tailMove(tail(), tail({ threadId: 't2' }), false)).toBe('end')
  })

  it('takes you to what you just sent, wherever you were reading', () => {
    expect(tailMove(tail(), tail({ unsentIds: ['local:1'] }), false)).toBe(
      'end',
    )
    // A second one, with the first still waiting.
    expect(
      tailMove(
        tail({ unsentIds: ['local:1'] }),
        tail({ unsentIds: ['local:1', 'local:2'] }),
        false,
      ),
    ).toBe('end')
  })

  it('follows the other person only for a reader at the end', () => {
    const next = tail({ newestId: 'm2' })
    expect(tailMove(tail(), next, true)).toBe('end')
    expect(tailMove(tail(), next, false)).toBe('offer')
  })

  it('does not move when the server’s copy takes the place of yours', () => {
    const sending = tail({ unsentIds: ['local:1'] })
    const copy = { newestId: 'm2', newestIsMine: true }
    // With the outbox row still there for a moment, and once it has gone.
    expect(
      tailMove(sending, tail({ ...copy, unsentIds: ['local:1'] }), false),
    ).toBe('stay')
    expect(tailMove(sending, tail(copy), false)).toBe('stay')
    expect(tailMove(tail(copy), tail(copy), false)).toBe('stay')
  })

  it('takes you to one of yours written somewhere else', () => {
    expect(
      tailMove(tail(), tail({ newestId: 'm2', newestIsMine: true }), false),
    ).toBe('end')
  })

  it('still follows the other person while a failed message sits at the foot', () => {
    const failed = tail({ unsentIds: ['local:1'] })
    const next = tail({ newestId: 'm2', unsentIds: ['local:1'] })
    expect(tailMove(failed, next, true)).toBe('end')
    expect(tailMove(failed, next, false)).toBe('offer')
  })

  it('does nothing when only older items load, or nothing is new', () => {
    // Load earlier changes neither end of the tail.
    expect(tailMove(tail(), tail(), false)).toBe('stay')
    expect(tailMove(tail(), tail(), true)).toBe('stay')
  })
})
