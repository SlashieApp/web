import { describe, expect, it } from 'vitest'

import {
  CURRENT_LOCATION_LABEL,
  DEFAULT_BROWSE_REFERENCE,
  URL_SEEDED_AREA_LABEL,
} from '../../helpers/browseReferenceLocation'
import bag from '../i11n.json'
import { formatTasksListTitle } from './searchResultsListTitle'

/** FE-422: the results heading, in both languages, with the app's words. */
describe('formatTasksListTitle', () => {
  const read = (count: number, area: string, hasMore = false) => [
    formatTasksListTitle(count, area, bag.en, hasMore),
    formatTasksListTitle(count, area, bag.zh_hk, hasMore),
  ]

  it('counts the tasks near a place', () => {
    expect(read(24, 'Camden')).toEqual([
      '24 tasks near Camden',
      'Camden附近有 24 個任務',
    ])
    expect(read(1, 'Camden')).toEqual([
      '1 task near Camden',
      'Camden附近有 1 個任務',
    ])
    expect(read(0, 'Camden')[0]).toBe('0 tasks near Camden')
  })

  it('adds a plus while another page exists, even on one', () => {
    expect(read(100, 'Camden', true)).toEqual([
      '100+ tasks near Camden',
      'Camden附近有 100+ 個任務',
    ])
    expect(read(1, 'Camden', true)[0]).toBe('1+ tasks near Camden')
  })

  it('names the places Slashie labels itself in the reader’s language', () => {
    expect(read(2, CURRENT_LOCATION_LABEL)).toEqual([
      '2 tasks near you',
      '你附近有 2 個任務',
    ])
    expect(read(2, URL_SEEDED_AREA_LABEL)).toEqual([
      '2 tasks near this area',
      '此區域附近有 2 個任務',
    ])
    expect(read(2, DEFAULT_BROWSE_REFERENCE.label)).toEqual([
      '2 tasks near London',
      '倫敦附近有 2 個任務',
    ])
  })
})
