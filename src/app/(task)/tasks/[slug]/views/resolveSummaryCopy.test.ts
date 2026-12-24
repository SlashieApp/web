import { TaskBudgetUnit } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import bag from '../i11n.json'
import { TASK_DETAIL_VIEWS } from './index'
import {
  type TaskSummaryCopyParams,
  reopenSubline,
  resolveSummaryCopy,
  summaryBudgetType,
  summaryWords,
} from './resolveSummaryCopy'
import type { TaskSummaryCopy, TaskSummaryCopyKey } from './types'

const params: TaskSummaryCopyParams = {
  count: 0,
  budgetType: 'fixed',
  amount: '£120',
  unit: '',
  name: 'Jordan',
  time: '',
}

function keysOf(ref: TaskSummaryCopy | null): TaskSummaryCopyKey[] {
  if (!ref) return []
  if (typeof ref === 'string') return [ref]
  if ('byCount' in ref) return Object.values(ref.byCount)
  if ('byDue' in ref) return Object.values(ref.byDue)
  return Object.values(ref.byBudget)
}

describe('resolveSummaryCopy', () => {
  it('fills in the other person', () => {
    expect(
      resolveSummaryCopy('invoiceSentWorkerSubline', params, bag.en.summary),
    ).toBe('Mark it paid once Jordan has paid you. That completes the job.')
    expect(
      resolveSummaryCopy('invoiceSentOwnerHeadline', params, bag.zh_hk.summary),
    ).toBe('Jordan 向你傳送了發票')
  })

  it('picks the headline by live quote count', () => {
    const ref = TASK_DETAIL_VIEWS['worker.open.notQuoted'].headline
    expect(resolveSummaryCopy(ref, params, bag.en.summary)).toBe(
      'Open for quotes',
    )
    expect(
      resolveSummaryCopy(ref, { ...params, count: 3 }, bag.en.summary),
    ).toBe('Open for quotes: 3 so far')
  })

  it('picks the earn headline by budget type', () => {
    const ref = TASK_DETAIL_VIEWS['customer.open'].headline
    expect(
      resolveSummaryCopy(
        ref,
        { ...params, budgetType: 'hourly' },
        bag.en.summary,
      ),
    ).toBe('You can earn £120 an hour')
    expect(
      resolveSummaryCopy(
        ref,
        { ...params, budgetType: 'none' },
        bag.en.summary,
      ),
    ).toBe('Open for quotes')
  })

  it('returns null when a view has no line', () => {
    expect(resolveSummaryCopy(null, params, bag.en.summary)).toBeNull()
  })
})

describe('invoice sub-lines (FE-641)', () => {
  const line = (name: keyof typeof TASK_DETAIL_VIEWS) =>
    resolveSummaryCopy(TASK_DETAIL_VIEWS[name].subline, params, bag.en.summary)

  it('tells each side what happens once the booked time has started', () => {
    expect(line('owner.booked.ready')).toBe(
      'When the work is done, Jordan sends you an invoice here. You pay them directly.',
    )
    expect(line('worker.booked.ready')).toBe(
      'When the work is done, send your invoice. Mark it paid once you have been paid.',
    )
  })

  it('tells the customer to pay directly or dispute, and the worker what a dispute opens', () => {
    expect(line('owner.booked.invoiceSent')).toBe(
      'Pay Jordan directly, by one of the ways on the invoice. If something is wrong, dispute it.',
    )
    expect(line('worker.booked.invoiceDisputed')).toBe(
      'Send a corrected invoice, or mark it paid if you have been paid. Reviews are open.',
    )
  })

  it('promises no date in any sub-line: nothing completes by itself', () => {
    for (const view of Object.values(TASK_DETAIL_VIEWS)) {
      for (const key of keysOf(view.subline)) {
        expect(bag.en.summary[key]).not.toContain('{date}')
        expect(bag.zh_hk.summary[key]).not.toContain('{date}')
      }
    }
  })
})

// FE-718: the words Ryan approved, and the pair without a time.
describe('on the way', () => {
  const lines = (
    name: keyof typeof TASK_DETAIL_VIEWS,
    over: { isOnTheWay?: boolean; time?: string } = {},
    locale: 'en' | 'zh_hk' = 'en',
  ) => {
    const words = summaryWords(
      TASK_DETAIL_VIEWS[name],
      over.isOnTheWay ?? false,
    )
    const values = { ...params, time: over.time ?? '' }
    return [words.headline, words.subline].map((ref) =>
      resolveSummaryCopy(ref, values, bag[locale].summary),
    )
  }

  it('asks the worker to say when they set off', () => {
    expect(lines('worker.booked.setOff')).toEqual([
      'You are booked for this job',
      'Tell Jordan when you set off. Send your invoice when the work is done.',
    ])
    expect(lines('worker.booked.setOff', {}, 'zh_hk')).toEqual([
      '你已獲預約做這份工作',
      '出發時通知 Jordan。工作完成後，傳送你的發票。',
    ])
  })

  it('tells the worker what the customer was told', () => {
    const due = { isOnTheWay: true, time: '13:40' }
    expect(lines('worker.booked.onTheWay', due)).toEqual([
      "You're on the way",
      "You told Jordan you're due about 13:40. Send your invoice when the work is done.",
    ])
    expect(lines('worker.booked.onTheWay', { isOnTheWay: true })).toEqual([
      "You're on the way",
      'You told Jordan it may be more than 30 minutes. Send your invoice when the work is done.',
    ])
    expect(lines('worker.booked.onTheWay', due, 'zh_hk')).toEqual([
      '你正在途中',
      '你已通知 Jordan，預計 13:40 左右到達。工作完成後，傳送你的發票。',
    ])
  })

  it('tells the customer the same before the booked start and after it', () => {
    for (const name of [
      'owner.booked.beforeStart',
      'owner.booked.ready',
    ] as const) {
      const due = { isOnTheWay: true, time: '13:40' }
      expect(lines(name, due), name).toEqual([
        'Jordan is on the way',
        'Due about 13:40. When the work is done, Jordan sends you an invoice and you pay them directly.',
      ])
      expect(lines(name, { isOnTheWay: true }), name).toEqual([
        'Jordan is on the way',
        'It may be more than 30 minutes. When the work is done, Jordan sends you an invoice and you pay them directly.',
      ])
      expect(lines(name, due, 'zh_hk'), name).toEqual([
        'Jordan 正在途中',
        '預計 13:40 左右到達。工作完成後，Jordan 會向你傳送發票，你直接付款給對方。',
      ])
    }
  })

  it('changes no other view: a request, an invoice and the worker from the start keep their words', () => {
    for (const [name, view] of Object.entries(TASK_DETAIL_VIEWS)) {
      expect(summaryWords(view, false), name).toBe(view)
      if (/^owner\.booked\.(beforeStart|ready)$/.test(name)) continue
      expect(summaryWords(view, true), name).toBe(view)
    }
  })
})

describe('reopenSubline (BE-113)', () => {
  const line = (
    name: keyof typeof TASK_DETAIL_VIEWS,
    canReopen: boolean,
    locale: 'en' | 'zh_hk' = 'en',
  ) =>
    resolveSummaryCopy(
      reopenSubline(TASK_DETAIL_VIEWS[name].subline, canReopen),
      params,
      bag[locale].summary,
    )

  it('points the owner at Reopen task when they can reopen', () => {
    expect(line('owner.bookingCancelled', true)).toBe(
      'The booking with Jordan was cancelled. Reopen the task to take quotes again.',
    )
    expect(line('owner.bookingCancelled', true, 'zh_hk')).toBe(
      '與 Jordan 的預約已取消。重新開放任務即可再次接受報價。',
    )
  })

  it('keeps the Post it again line when Repost is the main button', () => {
    expect(line('owner.bookingCancelled', false)).toBe(
      'The booking with Jordan was cancelled. Post the task again if you still need help.',
    )
    expect(line('owner.bookingCancelled', false, 'zh_hk')).toBe(
      '與 Jordan 的預約已取消。如仍需要幫手，可以重新發佈任務。',
    )
  })

  it('changes no other sub-line, and none stays none', () => {
    for (const [name, view] of Object.entries(TASK_DETAIL_VIEWS)) {
      if (name === 'owner.bookingCancelled') continue
      expect(reopenSubline(view.subline, true), name).toBe(view.subline)
      expect(reopenSubline(view.subline, false), name).toBe(view.subline)
    }
    expect(reopenSubline(null, true)).toBeNull()
  })

  it('says the owner may reopen, and that the quote still counts, to a worker in the dark', () => {
    expect(line('worker.otherBookingEnded', false)).toBe(
      'The customer may reopen this task. Your quote still counts.',
    )
    expect(line('worker.otherBookingEnded', false, 'zh_hk')).toBe(
      '顧客可能會重新開放此任務，你的報價仍然有效。',
    )
  })
})

describe('summaryBudgetType', () => {
  const budget = (unit: TaskBudgetUnit, customUnit: string | null = null) => ({
    amount: 20,
    currency: 'GBP',
    unit,
    customUnit,
  })

  it('reads each unit, and no budget (an open budget) as none (FE-584)', () => {
    expect(summaryBudgetType(budget(TaskBudgetUnit.PerHour))).toBe('hourly')
    expect(summaryBudgetType(budget(TaskBudgetUnit.PerDay))).toBe('daily')
    expect(summaryBudgetType(budget(TaskBudgetUnit.PerWeek))).toBe('weekly')
    expect(summaryBudgetType(budget(TaskBudgetUnit.PerVisit))).toBe('visit')
    expect(summaryBudgetType(budget(TaskBudgetUnit.PerItem))).toBe('item')
    expect(summaryBudgetType(budget(TaskBudgetUnit.Total))).toBe('fixed')
    expect(summaryBudgetType(budget(TaskBudgetUnit.Custom, 'per room'))).toBe(
      'custom',
    )
    expect(summaryBudgetType(null)).toBe('none')
    // An older budget read by its type.
    expect(summaryBudgetType({ amount: 20, type: 'PER_HOUR' })).toBe('hourly')
  })

  it('the earn headline says the unit, in both languages', () => {
    const headline = (
      budgetType: TaskSummaryCopyParams['budgetType'],
      lang: 'en' | 'zh_hk' = 'en',
    ) =>
      resolveSummaryCopy(
        TASK_DETAIL_VIEWS['guest.open'].headline,
        { ...params, budgetType, amount: '£15', unit: 'per room' },
        bag[lang].summary,
      )
    expect(headline('weekly')).toBe('You can earn £15 a week')
    expect(headline('visit')).toBe('You can earn £15 a visit')
    expect(headline('item')).toBe('You can earn £15 an item')
    expect(headline('custom')).toBe('You can earn £15 per room')
    expect(headline('custom', 'zh_hk')).toBe('你可賺取 £15（per room）')
    expect(headline('none')).toBe('Open for quotes')
  })
})

describe('summary copy', () => {
  it('has every view copy key in English and Traditional Chinese', () => {
    const used = Object.values(TASK_DETAIL_VIEWS).flatMap((view) => [
      ...keysOf(view.headline),
      ...keysOf(view.subline),
      ...keysOf(reopenSubline(view.subline, true)),
      ...keysOf(view.onTheWay?.headline ?? null),
      ...keysOf(view.onTheWay?.subline ?? null),
    ])
    for (const key of new Set(used)) {
      expect(bag.en.summary[key], `en.summary.${key}`).toEqual(
        expect.any(String),
      )
      expect(bag.zh_hk.summary[key], `zh_hk.summary.${key}`).toEqual(
        expect.any(String),
      )
    }
  })

  it('uses no em dashes', () => {
    const text = JSON.stringify([bag.en.summary, bag.zh_hk.summary])
    expect(text).not.toContain('—')
  })
})
