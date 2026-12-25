import { describe, expect, it } from 'vitest'

import { browseDatePresetRange } from '../../helpers/taskBrowseHelpers'
import { buildSearchUrl, parseSearchUrlState } from './searchQueryParams'

/** The state the page would open with on this address. */
const open = (url: string) =>
  parseSearchUrlState(
    Object.fromEntries(new URL(url, 'https://x').searchParams),
  )

describe('the search address', () => {
  it('opens on the words, centre, date and budget it was left with', () => {
    const state = {
      lat: 51.5,
      lng: -0.1,
      taskSearchText: 'leaking tap',
      dateFilter: {
        preset: 'custom',
        from: '2026-12-25',
        to: '2026-12-28',
      },
      budget: { min: 50, max: 100 },
    } as const
    expect(open(buildSearchUrl(state))).toMatchObject(state)
  })

  it('keeps one-sided dates and budgets one-sided', () => {
    const state = {
      dateFilter: { preset: 'custom', from: '', to: '2026-12-28' },
      budget: { min: null, max: 100 },
    } as const
    expect(buildSearchUrl(state)).toBe('/search?date=..2026-12-28&max=100')
    expect(open(buildSearchUrl(state))).toMatchObject(state)
  })

  it('reads Today and This week as the days they are now', () => {
    const today = { preset: 'today', from: '2020-01-01', to: '2020-01-01' }
    const url = buildSearchUrl({ dateFilter: { ...today, preset: 'today' } })
    expect(url).toBe('/search?date=today')
    expect(open(url).dateFilter).toEqual(browseDatePresetRange('today'))
    expect(open('/search?date=week').dateFilter).toEqual(
      browseDatePresetRange('week'),
    )
  })

  it('says nothing of a date or budget that is not set', () => {
    expect(buildSearchUrl({ budget: { min: null, max: null } })).toBe('/search')
    expect(open('/search')).toEqual(parseSearchUrlState({}))
    expect(open('/search').dateFilter).toBeUndefined()
    expect(open('/search').budget).toBeUndefined()
  })

  it('drops a day that does not exist and a budget that cannot match', () => {
    expect(open('/search?date=2026-02-31..').dateFilter).toBeUndefined()
    expect(open('/search?date=soon').dateFilter).toBeUndefined()
    expect(open('/search?date=2026-12-25..x').dateFilter).toEqual({
      preset: 'custom',
      from: '2026-12-25',
      to: '',
    })
    expect(open('/search?min=100&max=50').budget).toBeUndefined()
    expect(open('/search?min=cheap').budget).toBeUndefined()
  })
})
