import {
  Currency,
  TaskBudgetUnit,
  TaskDateTimeType,
  TaskPaymentMethod,
  TaskStatus,
} from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import { taskCardWords } from '@/app/(task)/helpers/taskCardWords/taskCardWords'

import {
  type PublicUserOpenTask,
  toPublicUserTaskCard,
} from './publicProfileTaskCard'

function openTask(
  overrides: Partial<PublicUserOpenTask> = {},
): PublicUserOpenTask {
  return {
    id: 'task-1',
    title: 'Fix a leaking tap',
    description: 'Kitchen tap drips overnight.',
    categories: ['HANDYMAN'],
    status: TaskStatus.Open,
    views: 1,
    images: [],
    budget: {
      amount: 85,
      currency: Currency.Gbp,
      unit: TaskBudgetUnit.Total,
    },
    paymentMethods: [TaskPaymentMethod.Cash],
    datetime: { date: null, time: null, type: TaskDateTimeType.Flexible },
    location: { name: 'Kennedy Town' },
    ...overrides,
  }
}

describe('toPublicUserTaskCard', () => {
  it('maps public task fields onto the browse card', () => {
    const card = toPublicUserTaskCard(openTask(), taskCardWords('en'))
    expect(card).toMatchObject({
      id: 'task-1',
      title: 'Fix a leaking tap',
      location: 'Kennedy Town',
      priceLabel: '£85',
      priceUnitLabel: 'Fixed price',
      categories: ['Handyman'],
      timingLabel: 'Flexible',
    })
    expect(card.viewsLabel).toBeUndefined()
  })

  it('an open budget (or a zero one) reads "Open budget" with no unit, as on Search', () => {
    for (const budget of [
      null,
      { amount: 0, currency: Currency.Gbp, unit: TaskBudgetUnit.Total },
    ]) {
      const card = toPublicUserTaskCard(
        openTask({ budget }),
        taskCardWords('en'),
      )
      expect(card.priceLabel).toBe('Open budget')
      expect(card.priceUnitLabel).toBeUndefined()
    }
    expect(
      toPublicUserTaskCard(openTask({ budget: null }), taskCardWords('zh-hk'))
        .priceLabel,
    ).toBe('開放預算')
  })

  it('writes the time in the reader’s language (FE-675)', () => {
    const before = openTask({
      datetime: {
        date: '2026-06-21',
        time: null,
        type: TaskDateTimeType.Before,
      },
    })
    expect(toPublicUserTaskCard(before, taskCardWords('en')).timingLabel).toBe(
      'Before 21 Jun',
    )
    expect(
      toPublicUserTaskCard(before, taskCardWords('zh-hk')).timingLabel,
    ).toBe('6月21日前')
    expect(
      toPublicUserTaskCard(openTask(), taskCardWords('zh-hk')).timingLabel,
    ).toBe('時間彈性')
  })

  it('the poster’s own unit, as typed', () => {
    const card = toPublicUserTaskCard(
      openTask({
        budget: {
          amount: 15,
          currency: Currency.Gbp,
          unit: TaskBudgetUnit.Custom,
          customUnit: 'per room',
        },
      }),
      taskCardWords('en'),
    )
    expect(card.priceUnitLabel).toBe('per room')
  })
})
