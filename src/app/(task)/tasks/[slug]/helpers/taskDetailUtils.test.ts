import { Currency } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import bag from '../i11n.json'
import {
  STORY_WORKER_ID,
  storyPublicQuote,
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from './taskDetailStoryFixtures'
import {
  taskBudgetDisplayLine,
  taskDetailLocationLabel,
  taskDetailMapCoordinates,
  taskReportSubject,
} from './taskDetailUtils'

const gbp = (amount: number) => ({ amount, currency: Currency.Gbp })

const OPEN = 'Open budget'

describe('taskBudgetDisplayLine', () => {
  const task = storyTaskDetail({
    quotes: [
      storyTaskQuote({ id: 'q-1', price: gbp(95) }),
      storyTaskQuote({ id: 'q-2', workerUserId: 'worker-2', price: gbp(85) }),
    ],
  })

  it("gives the owner the quotes' range with an en dash", () => {
    expect(taskBudgetDisplayLine(task, 'owner', OPEN)).toBe('£85–£95')
    expect(
      taskBudgetDisplayLine(
        storyTaskDetail({ quotes: [storyTaskQuote({ price: gbp(85) })] }),
        'owner',
        OPEN,
      ),
    ).toBe('£85')
  })

  it('gives anyone else the budget unless they quoted', () => {
    const others = storyTaskDetail({
      quotes: [storyPublicQuote({ price: gbp(60) })],
    })
    expect(taskBudgetDisplayLine(others, 'visitor', OPEN)).toBe('£120')
    expect(taskBudgetDisplayLine(others, 'visitor', OPEN, null)).toBe('£120')
    expect(taskBudgetDisplayLine(others, 'visitor', OPEN, 'someone-else')).toBe(
      '£120',
    )
    // Their own quote's price once they've quoted.
    expect(taskBudgetDisplayLine(task, 'visitor', OPEN, STORY_WORKER_ID)).toBe(
      '£95',
    )
  })

  it('an open budget with no quotes reads the given label (FE-584)', () => {
    expect(
      taskBudgetDisplayLine(
        storyTaskDetail({ budget: null, quotes: [] }),
        'owner',
        OPEN,
      ),
    ).toBe('Open budget')
  })
})

describe('where the page draws a task (FE-472)', () => {
  // The API's public point for everyone else; the booked snapshot is exact.
  const task = storyTaskDetail({
    location: {
      lat: 51.5081,
      lng: -0.1269,
      name: 'Westminster',
      address: null,
    },
  })
  const order = storyTaskOrder()

  it('centres on location as the API returned it unless the viewer has the exact location', () => {
    expect(taskDetailMapCoordinates(task, order, false)).toEqual({
      lat: 51.5081,
      lng: -0.1269,
    })
    expect(taskDetailMapCoordinates(task, null, false)).toEqual({
      lat: 51.5081,
      lng: -0.1269,
    })
  })

  it("prefers the booked snapshot's spot only for an exact viewer", () => {
    expect(taskDetailMapCoordinates(task, order, true)).toEqual({
      lat: 51.5074,
      lng: -0.1278,
    })
    expect(taskDetailMapCoordinates(task, null, true)).toEqual({
      lat: 51.5081,
      lng: -0.1269,
    })
  })

  it('never reads an order address for a viewer without the exact location', () => {
    expect(
      taskDetailLocationLabel({
        task,
        myOrder: order,
        showExactLocation: false,
        copy: bag.en.details,
      }),
    ).toBe('Westminster')
    expect(
      taskDetailLocationLabel({
        task,
        myOrder: order,
        showExactLocation: true,
        copy: bag.en.details,
      }),
    ).toBe('12 Example Street, London SW1A 1AA')
  })

  it('says what is missing in the reader’s language when there is no address', () => {
    const bare = storyTaskDetail({ location: null } as never)
    const read = (copy: typeof bag.en.details, exact: boolean) =>
      taskDetailLocationLabel({
        task: bare,
        myOrder: null,
        showExactLocation: exact,
        copy,
      })
    expect(read(bag.en.details, false)).toBe('Approximate area')
    expect(read(bag.zh_hk.details, false)).toBe('大概位置')
    expect(read(bag.en.details, true)).toBe(
      'Address shared when your quote is accepted',
    )
    expect(read(bag.zh_hk.details, true)).toBe('接受報價後會顯示地址')
  })
})

describe('the report summary of a task (FE-755)', () => {
  it('names a starter category in the reader’s language', () => {
    const task = storyTaskDetail({ categories: ['CLEANING', 'Gardening'] })
    expect(taskReportSubject(task, null, 'zh-hk').targetMeta).toContain(
      '· 清潔、園藝',
    )
    expect(taskReportSubject(task).targetMeta).toContain(
      '· Cleaning, Gardening',
    )
  })

  it('does the same for one guessed from the title', () => {
    const task = storyTaskDetail({
      title: 'Clean the flat',
      description: '',
      categories: [],
    })
    expect(taskReportSubject(task, null, 'zh-hk').targetMeta).toContain(
      '· 清潔',
    )
  })
})
