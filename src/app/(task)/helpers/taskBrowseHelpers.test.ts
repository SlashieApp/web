import { TaskDateTimeType } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import type { TaskListItem } from '@/graphql/tasks-query.types'

import {
  browseCoverageMiles,
  browseDatePresetRange,
  buildActiveBrowseFilterTags,
  parseBrowseBudget,
  taskCardMetaParts,
  taskDistanceLabelFromReference,
  taskDistanceShortLabelFromReference,
  taskScheduleCompactLabel,
} from './taskBrowseHelpers'
import { taskCardWords } from './taskCardWords/taskCardWords'

function listTask(overrides: Partial<TaskListItem> = {}): TaskListItem {
  return {
    id: 'task-1',
    title: 'Mount a TV',
    description: 'Need a worker.',
    categories: ['TECH_SETUP'],
    status: 'OPEN',
    createdAt: '2026-06-01T10:00:00.000Z',
    ...overrides,
  }
}

const copy = {
  today: 'Today',
  thisWeek: 'This week',
  fromDate: 'From {date}',
  untilDate: 'Until {date}',
  budgetFrom: '{amount}+',
  budgetUpTo: 'Up to {amount}',
}

describe('buildActiveBrowseFilterTags', () => {
  it('has no chips when nothing is applied', () => {
    expect(
      buildActiveBrowseFilterTags(
        {
          searchText: ' ',
          dateFilter: null,
          budget: { min: null, max: null },
        },
        copy,
      ),
    ).toEqual([])
  })

  it('labels search, date and a sterling budget', () => {
    const tags = buildActiveBrowseFilterTags(
      {
        searchText: 'garden',
        dateFilter: { preset: 'custom', from: '2026-10-12', to: '2026-10-20' },
        budget: { min: 1000, max: null },
      },
      copy,
    )
    expect(tags).toEqual([
      { kind: 'search', label: '“garden”' },
      { kind: 'date', label: '12 Oct – 20 Oct' },
      { kind: 'budget', label: '£1,000+' },
    ])
  })

  it('names the quick picks and an upper-only budget', () => {
    const tags = buildActiveBrowseFilterTags(
      {
        searchText: '',
        dateFilter: { preset: 'week', from: '2026-10-12', to: '2026-10-18' },
        budget: { min: null, max: 80 },
      },
      copy,
    )
    expect(tags.map((tag) => tag.label)).toEqual(['This week', 'Up to £80'])
  })
})

describe('browseDatePresetRange', () => {
  it('runs This week from today to Sunday', () => {
    // Monday 12 Oct 2026.
    const monday = new Date(2026, 9, 12, 9)
    expect(browseDatePresetRange('week', monday)).toEqual({
      preset: 'week',
      from: '2026-10-12',
      to: '2026-10-18',
    })
    expect(browseDatePresetRange('today', monday).to).toBe('2026-10-12')
    // Sunday is a one-day week.
    expect(browseDatePresetRange('week', new Date(2026, 9, 18)).to).toBe(
      '2026-10-18',
    )
  })
})

describe('parseBrowseBudget', () => {
  it('reads whole pounds and flags min above max', () => {
    expect(parseBrowseBudget('20', '')).toEqual({
      min: 20,
      max: null,
      invalid: false,
    })
    expect(parseBrowseBudget('abc', '-5')).toEqual({
      min: null,
      max: null,
      invalid: false,
    })
    expect(parseBrowseBudget('90', '40').invalid).toBe(true)
  })
})

describe('taskCardMetaParts', () => {
  it('carries the budget’s small label beside the amount (FE-584)', () => {
    expect(
      taskCardMetaParts({ priceLabel: '£60', priceUnitLabel: 'Per day' })[0],
    ).toEqual({ kind: 'budget', label: '£60', detail: 'Per day' })
    expect(
      taskCardMetaParts({ priceLabel: 'Open budget', priceUnitLabel: '' })[0],
    ).toEqual({ kind: 'budget', label: 'Open budget', detail: undefined })
  })

  it('keeps budget · distance · timing and drops empties', () => {
    expect(
      taskCardMetaParts({
        priceLabel: '£120',
        distanceLabel: '1.2 miles',
        timingLabel: 'Flexible',
      }),
    ).toEqual([
      { kind: 'budget', label: '£120' },
      { kind: 'distance', label: '1.2 miles' },
      { kind: 'timing', label: 'Flexible' },
    ])
    expect(
      taskCardMetaParts({
        priceLabel: '',
        distanceLabel: 'Nearby',
        timingLabel: null,
      }),
    ).toEqual([{ kind: 'distance', label: 'Nearby' }])
  })

  it('puts the timing first when it leads', () => {
    expect(
      taskCardMetaParts({
        priceLabel: '£120',
        timingLabel: 'Today 14:00',
        timingFirst: true,
      }),
    ).toEqual([
      { kind: 'timing', label: 'Today 14:00' },
      { kind: 'budget', label: '£120' },
    ])
  })
})

describe('browseCoverageMiles', () => {
  const near = listTask({ location: { lat: 51.5, lng: -0.1 } })
  const far = listTask({ id: 'far', location: { lat: 51.6, lng: -0.1 } })

  it('is unknown before the first page', () => {
    expect(browseCoverageMiles(undefined, true, 51.5, -0.1)).toBeNull()
  })

  it('covers the whole map once every match is loaded, or none exist', () => {
    expect(browseCoverageMiles([near, far], false, 51.5, -0.1)).toBe(
      Number.POSITIVE_INFINITY,
    )
    expect(browseCoverageMiles([], false, 51.5, -0.1)).toBe(
      Number.POSITIVE_INFINITY,
    )
  })

  it('reaches the furthest loaded task while more pages remain', () => {
    const miles = browseCoverageMiles([near, far], true, 51.5, -0.1)
    expect(miles).toBeCloseTo(6.9, 1)
  })

  it('skips tasks without a map point', () => {
    const noPoint = listTask({ id: 'none', location: null })
    expect(browseCoverageMiles([near, noPoint], true, 51.5, -0.1)).toBe(0)
  })
})

describe('time and distance in the reader’s language (FE-675)', () => {
  const en = taskCardWords('en')
  const zh = taskCardWords('zh-hk')
  const from = { lat: 51.5, lng: -0.12 }
  const at = (lat: number) =>
    listTask({ location: { lat, lng: -0.12, name: 'Camden' } })

  it('distance: nearby, a tenth of a mile under ten, then whole miles', () => {
    expect(taskDistanceLabelFromReference(at(51.5), from, en)).toBe('Nearby')
    expect(taskDistanceLabelFromReference(at(51.5), from, zh)).toBe('就在附近')
    expect(taskDistanceLabelFromReference(at(51.53), from, en)).toBe(
      '2.1 miles away',
    )
    expect(taskDistanceLabelFromReference(at(51.53), from, zh)).toBe(
      '距離 2.1 英里',
    )
    expect(taskDistanceShortLabelFromReference(at(51.53), from, en)).toBe(
      '2.1 miles',
    )
    expect(taskDistanceShortLabelFromReference(at(51.8), from, zh)).toBe(
      '21 英里',
    )
  })

  it('no map point: no distance', () => {
    expect(taskDistanceLabelFromReference(listTask(), from, en)).toBeUndefined()
  })

  it('time: flexible, today, tomorrow, before a date, and a date', () => {
    const now = new Date('2026-06-15T09:00:00')
    const when = (type: TaskDateTimeType, date: string | null = null) => ({
      type,
      date,
      time: null,
    })
    const read = (datetime: ReturnType<typeof when>) => [
      taskScheduleCompactLabel(datetime, en, now),
      taskScheduleCompactLabel(datetime, zh, now),
    ]
    expect(read(when(TaskDateTimeType.Flexible))).toEqual([
      'Flexible',
      '時間彈性',
    ])
    expect(read(when(TaskDateTimeType.Exact, '2026-06-15'))).toEqual([
      'Today',
      '今天',
    ])
    expect(read(when(TaskDateTimeType.Exact, '2026-06-16'))).toEqual([
      'Tomorrow',
      '明天',
    ])
    expect(read(when(TaskDateTimeType.Before, '2026-06-21'))).toEqual([
      'Before 21 Jun',
      '6月21日前',
    ])
    const [english, chinese] = read(when(TaskDateTimeType.Exact, '2026-07-04'))
    expect(english).toContain('Jul')
    expect(chinese).toContain('7月4日')
    expect(chinese).not.toMatch(/[A-Za-z]/)
  })
})
