import { Currency, TaskBudgetUnit } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import type { TaskListItem } from '@/graphql/tasks-query.types'

import type { BrowseReferenceLocation } from './browseReferenceLocation'
import { taskBudgetPinLabel } from './taskBudget/taskBudget'
import { taskCardWords } from './taskCardWords/taskCardWords'
import { taskViewerRole, toBrowseTaskCard } from './toBrowseTaskCard'

const reference: BrowseReferenceLocation = {
  lat: 51.5014,
  lng: -0.1419,
  label: 'Southwark',
  source: 'manual',
}

function listTask(overrides: Partial<TaskListItem> = {}): TaskListItem {
  return {
    id: 'task-1',
    title: 'Mount a TV',
    description: 'Need a worker.',
    categories: ['TECH_SETUP'],
    status: 'OPEN',
    createdAt: '2026-06-01T10:00:00.000Z',
    location: {
      lat: 51.5014,
      lng: -0.1419,
      name: 'Southwark',
    },
    ...overrides,
  }
}

describe('toBrowseTaskCard', () => {
  it('is the home card: time as a tag, no budget or distance drawn (Ryan 22 Nov)', () => {
    const card = toBrowseTaskCard(
      listTask({
        budget: {
          amount: 85,
          currency: Currency.Gbp,
          unit: TaskBudgetUnit.Total,
        },
        datetime: { type: 'FLEXIBLE' },
      } as Partial<TaskListItem>),
      reference,
      null,
      taskCardWords('en'),
    )
    expect(card.layout).toBe('home')
    // The time the tag shows.
    expect(card.timingLabel).toBeTruthy()
    // Still carried for the task page the card opens, not drawn on the card.
    expect(card.priceLabel).toBe('£85')
    expect(card.distanceLabel).toBeTruthy()
  })

  it('carries the price its pin shows, for the laptop list (FE-703)', () => {
    for (const locale of ['en', 'zh-hk'] as const) {
      const words = taskCardWords(locale)
      for (const unit of Object.values(TaskBudgetUnit)) {
        const budget = {
          amount: 1250,
          currency: Currency.Gbp,
          unit,
          customUnit: unit === TaskBudgetUnit.Custom ? 'per room' : null,
        }
        expect(
          toBrowseTaskCard(
            listTask({ budget } as Partial<TaskListItem>),
            reference,
            null,
            words,
          ).priceLabel,
        ).toBe(taskBudgetPinLabel(budget, words.budget))
      }
      // The pin has room for "Open"; the card says "Open budget".
      expect(
        toBrowseTaskCard(listTask({ budget: null }), reference, null, words)
          .priceLabel,
      ).toContain(taskBudgetPinLabel(null, words.budget))
    }
  })

  it('an open budget reads "Open budget", with no unit (FE-584)', () => {
    const card = toBrowseTaskCard(
      listTask({ budget: null }),
      reference,
      null,
      taskCardWords('en'),
    )
    expect(card.priceLabel).toBe('Open budget')
    expect(card.priceUnitLabel).toBeUndefined()
    expect(card.categories).toEqual(['Tech setup'])
    expect(
      toBrowseTaskCard(
        listTask({ budget: null }),
        reference,
        null,
        taskCardWords('zh-hk'),
      ).priceLabel,
    ).toBe('開放預算')
  })

  it('has no English on it in Chinese (FE-675)', () => {
    const card = toBrowseTaskCard(
      listTask({
        location: { lat: 51.53, lng: -0.1419, name: '' },
        datetime: { type: 'FLEXIBLE' },
      } as Partial<TaskListItem>),
      reference,
      null,
      taskCardWords('zh-hk'),
    )
    expect(card.timingLabel).toBe('時間彈性')
    expect(card.distanceLabel).toBe('2.0 英里')
    expect(card.location).toBe('地點可向對方查詢')
  })

  it('a priced task: the amount, and its unit in the reader’s language or as typed', () => {
    const card = (
      budget: TaskListItem['budget'],
      words = taskCardWords('en'),
    ) => toBrowseTaskCard(listTask({ budget }), reference, null, words)
    const total = card({
      amount: 85,
      currency: Currency.Gbp,
      unit: TaskBudgetUnit.Total,
    })
    expect(total.priceLabel).toBe('£85')
    expect(total.priceUnitLabel).toBe('Fixed price')
    expect(
      card(
        { amount: 20, currency: Currency.Gbp, unit: TaskBudgetUnit.PerHour },
        taskCardWords('zh-hk'),
      ).priceUnitLabel,
    ).toBe('按小時')
    expect(
      card({
        amount: 15,
        currency: Currency.Gbp,
        unit: TaskBudgetUnit.Custom,
        customUnit: 'per room',
      }).priceUnitLabel,
    ).toBe('per room')
  })
})

describe('taskViewerRole', () => {
  const quote = (workerUserId: string) => ({
    id: `q-${workerUserId}`,
    taskId: 'task-1',
    workerUserId,
    status: 'PENDING',
    createdAt: '2026-10-01T00:00:00.000Z',
  })

  it('marks tasks you posted as Hosted', () => {
    const task = listTask({ poster: { id: 'me' } })
    expect(taskViewerRole(task, 'me')).toBe('hosted')
    expect(
      toBrowseTaskCard(task, reference, 'me', taskCardWords('en')).viewerRole,
    ).toBe('hosted')
  })

  it('marks tasks you quoted on as Quoted', () => {
    const task = listTask({
      poster: { id: 'alex' },
      quotes: [quote('sam'), quote('me')],
    })
    expect(taskViewerRole(task, 'me')).toBe('quoted')
  })

  it('leaves everyone else, and guests, without a role', () => {
    const task = listTask({ poster: { id: 'alex' }, quotes: [quote('sam')] })
    expect(taskViewerRole(task, 'me')).toBeUndefined()
    expect(taskViewerRole(task, null)).toBeUndefined()
    expect(
      toBrowseTaskCard(task, reference, null, taskCardWords('en')).viewerRole,
    ).toBeUndefined()
  })
})
