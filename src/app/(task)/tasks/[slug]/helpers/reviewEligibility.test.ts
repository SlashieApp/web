import { describe, expect, it } from 'vitest'

import { canReviewOrder } from './reviewEligibility'

const order = {
  status: 'COMPLETED',
  customerUserId: 'customer-1',
  workerUserId: 'worker-1',
}

describe('canReviewOrder', () => {
  it('allows the customer and the worker on a COMPLETED order', () => {
    expect(
      canReviewOrder({
        userId: 'customer-1',
        posterId: 'someone-else',
        order,
        taskCancelled: false,
      }),
    ).toBe(true)
    expect(
      canReviewOrder({
        userId: 'worker-1',
        posterId: 'customer-1',
        order,
        taskCancelled: false,
      }),
    ).toBe(true)
  })

  it('allows the task poster when they are the customer of record', () => {
    expect(
      canReviewOrder({
        userId: 'customer-1',
        posterId: 'customer-1',
        order,
        taskCancelled: false,
      }),
    ).toBe(true)
  })

  it('rejects a non-party, a cancelled task, and a missing order', () => {
    expect(
      canReviewOrder({
        userId: 'stranger',
        posterId: 'customer-1',
        order,
        taskCancelled: false,
      }),
    ).toBe(false)
    expect(
      canReviewOrder({
        userId: 'customer-1',
        posterId: 'customer-1',
        order,
        taskCancelled: true,
      }),
    ).toBe(false)
    expect(
      canReviewOrder({
        userId: 'customer-1',
        posterId: 'customer-1',
        order: null,
        taskCancelled: false,
      }),
    ).toBe(false)
  })

  it('does not treat CLOSED or in-progress done statuses as reviewable', () => {
    expect(
      canReviewOrder({
        userId: 'customer-1',
        posterId: 'customer-1',
        order: { ...order, status: 'CLOSED' },
        taskCancelled: false,
      }),
    ).toBe(false)
    expect(
      canReviewOrder({
        userId: 'customer-1',
        posterId: 'customer-1',
        order: { ...order, status: 'WORK_COMPLETED' },
        taskCancelled: false,
      }),
    ).toBe(false)
    expect(
      canReviewOrder({
        userId: 'customer-1',
        posterId: 'customer-1',
        order: { ...order, status: 'PAYMENT_ACKNOWLEDGED' },
        taskCancelled: false,
      }),
    ).toBe(false)
  })

  // BE-155: a dispute opens reviews on a booking that is not completed, and
  // they stay open if it is then cancelled.
  it('allows both parties once reviews are open, whatever the status', () => {
    for (const status of ['ACTIVE', 'CANCEL_REQUESTED', 'CANCELLED']) {
      const disputed = {
        ...order,
        status,
        reviewsOpenedAt: '2026-12-02T10:00:00Z',
      }
      for (const userId of ['customer-1', 'worker-1']) {
        expect(
          canReviewOrder({
            userId,
            posterId: 'customer-1',
            order: disputed,
            taskCancelled: false,
          }),
          `${status} ${userId}`,
        ).toBe(true)
      }
    }
  })

  it('stays locked on a live or cancelled booking with no paid invoice and no dispute', () => {
    for (const status of ['ACTIVE', 'CONFLICT', 'CANCELLED']) {
      expect(
        canReviewOrder({
          userId: 'customer-1',
          posterId: 'customer-1',
          order: { ...order, status, reviewsOpenedAt: null },
          taskCancelled: false,
        }),
        status,
      ).toBe(false)
    }
  })
})
