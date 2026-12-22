import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import {
  CURRENT_LOCATION_LABEL,
  DEFAULT_BROWSE_REFERENCE,
  URL_SEEDED_AREA_LABEL,
} from '@/app/(task)/helpers/browseReferenceLocation'

import bag from '../i11n.json'
import {
  type WorkerSearchItem,
  formatWorkersListTitle,
  workerDisplayName,
  workerDistanceLabel,
  workerExperienceShortLabel,
  workerRatingLabel,
  workerServiceAreaLabel,
  workerSubtitle,
  workerWorkPhoto,
  workersAreaFieldText,
  workersCoverAreaLabel,
  workersDistanceLabel,
  workersListState,
} from './workerSearchHelpers'

const dir = dirname(fileURLToPath(import.meta.url))

function item(summary: {
  average: number | null
  count: number
}): WorkerSearchItem {
  return { ratingSummary: summary } as WorkerSearchItem
}

describe('workerRatingLabel', () => {
  it('hides the average until there are 3 reviews', () => {
    expect(workerRatingLabel(item({ average: 5, count: 2 }))).toBeNull()
    expect(workerRatingLabel(item({ average: 4.5, count: 3 }))).toBe('4.5 (3)')
    expect(workerRatingLabel(item({ average: null, count: 4 }))).toBeNull()
  })
})

describe('how far away a worker is (FE-703)', () => {
  const camden = { lat: 51.539, lng: -0.1426, label: 'Camden' }
  const at = (lat: number | null, lng: number | null) =>
    ({ preferredLocation: { name: null, lat, lng } }) as WorkerSearchItem
  const peckham = at(51.474, -0.069)

  it('is measured from the area someone chose, however they chose it', () => {
    for (const source of ['manual', 'geolocation', 'preferred'] as const) {
      expect(
        workerDistanceLabel(peckham, { ...camden, source }, bag.en.card),
      ).toBe('5.5 miles away')
    }
    expect(
      workerDistanceLabel(
        peckham,
        { ...camden, source: 'manual' },
        bag.zh_hk.card,
      ),
    ).toBe('距離 5.5 英里')
    expect(
      workerDistanceLabel(
        at(51.539, -0.1427),
        { ...camden, source: 'manual' },
        bag.en.card,
      ),
    ).toBe('Nearby')
  })

  it('is left out until someone chooses an area', () => {
    expect(
      workerDistanceLabel(peckham, DEFAULT_BROWSE_REFERENCE, bag.en.card),
    ).toBeNull()
  })

  it('is left out for a worker with no place saved', () => {
    expect(
      workerDistanceLabel(
        at(null, null),
        { ...camden, source: 'manual' },
        bag.en.card,
      ),
    ).toBeNull()
  })
})

describe('the photo of their work on a tall card (FE-703)', () => {
  const photo = `https://cdn.slashie.app/users/${'a'.repeat(24)}/portfolio/${'b'.repeat(8)}-1111-1111-1111-${'c'.repeat(12)}.jpg`

  it('is the first one they uploaded, never a link to another host', () => {
    const worker = (portfolioUrls: string[]) =>
      ({ portfolioUrls }) as WorkerSearchItem
    expect(workerWorkPhoto(worker(['https://example.com/me.jpg', photo]))).toBe(
      photo,
    )
    expect(workerWorkPhoto(worker(['https://example.com/me.jpg']))).toBeNull()
    expect(workerWorkPhoto(worker([]))).toBeNull()
  })
})

describe('workersListState (FE-697)', () => {
  const nobody = {
    loading: false,
    hasError: false,
    count: 0,
    searchText: '',
    verifiedOnly: false,
    radiusMiles: 10,
  }

  it('says the area is empty when nothing they chose hides anyone', () => {
    expect(workersListState(nobody)).toBe('empty')
    expect(workersListState({ ...nobody, searchText: '  ' })).toBe('empty')
    // Looking further than the page starts with is not a filter to clear.
    expect(workersListState({ ...nobody, radiusMiles: 50 })).toBe('empty')
  })

  it('says nobody matches when words, Verified or a short distance narrow it', () => {
    expect(workersListState({ ...nobody, searchText: 'tiler' })).toBe('noMatch')
    expect(workersListState({ ...nobody, verifiedOnly: true })).toBe('noMatch')
    expect(workersListState({ ...nobody, radiusMiles: 5 })).toBe('noMatch')
  })

  it('never calls a failed or unfinished load an empty area', () => {
    expect(workersListState({ ...nobody, hasError: true })).toBe('error')
    expect(workersListState({ ...nobody, loading: true })).toBe('loading')
    // Try again: the failure stays behind until the new answer is in.
    expect(workersListState({ ...nobody, loading: true, hasError: true })).toBe(
      'loading',
    )
  })

  it('shows the workers it has, whatever else is going on', () => {
    expect(workersListState({ ...nobody, count: 3, hasError: true })).toBe(
      'results',
    )
  })
})

describe('worker search sort', () => {
  it('sorts by distance', () => {
    const src = readFileSync(
      join(dir, '../context/WorkerSearchProvider.tsx'),
      'utf8',
    )
    expect(src).toContain('WorkerSortField.Distance')
    expect(src).not.toContain('WorkerSortField.Rating')
  })
})

/**
 * FE-577: every line on a Find workers card and the results heading comes from copy, so zh-HK
 * readers see Chinese (the app's words, where it has them).
 */
describe('Find workers card lines in the reader’s language', () => {
  const worker = (fields: Record<string, unknown>) => fields as WorkerSearchItem

  it('a worker with no name is Worker / 工作者', () => {
    expect(workerDisplayName(worker({}), bag.en.card.nameFallback)).toBe(
      'Worker',
    )
    expect(workerDisplayName(worker({}), bag.zh_hk.card.nameFallback)).toBe(
      '工作者',
    )
    expect(
      workerDisplayName(
        worker({ user: { profile: { name: ' Maya ' } } }),
        bag.zh_hk.card.nameFallback,
      ),
    ).toBe('Maya')
  })

  it('no headline or area: Local worker on Slashie / Slashie 本地工作者', () => {
    expect(workerSubtitle(worker({}), bag.en.card.subtitleFallback)).toBe(
      'Local worker on Slashie',
    )
    expect(workerSubtitle(worker({}), bag.zh_hk.card.subtitleFallback)).toBe(
      'Slashie 本地工作者',
    )
  })

  it('an area with a radius reads in miles / 英里', () => {
    const w = worker({
      preferredLocation: { name: 'Camden' },
      serviceArea: { radiusMiles: 4.6 },
    })
    expect(workerServiceAreaLabel(w, bag.en.card.areaWithRadius)).toBe(
      'Camden (~5 miles)',
    )
    expect(workerServiceAreaLabel(w, bag.zh_hk.card.areaWithRadius)).toBe(
      'Camden（約 5 英里）',
    )
  })

  it('years of experience', () => {
    expect(
      workerExperienceShortLabel(worker({ yearsExperience: 1 }), bag.en.card),
    ).toBe('1 yr exp')
    expect(
      workerExperienceShortLabel(worker({ yearsExperience: 8 }), bag.en.card),
    ).toBe('8 yrs exp')
    expect(
      workerExperienceShortLabel(
        worker({ yearsExperience: 8 }),
        bag.zh_hk.card,
      ),
    ).toBe('8 年經驗')
    expect(
      workerExperienceShortLabel(
        worker({ yearsExperience: 0 }),
        bag.zh_hk.card,
      ),
    ).toBeNull()
  })

  it('the results heading', () => {
    expect(formatWorkersListTitle(3, 'Camden', bag.en)).toBe(
      '3 workers near Camden',
    )
    expect(formatWorkersListTitle(1, 'Camden', bag.en)).toBe(
      '1 worker near Camden',
    )
    expect(formatWorkersListTitle(3, 'Camden', bag.zh_hk)).toBe(
      'Camden附近有 3 位工作者',
    )
    expect(formatWorkersListTitle(2, CURRENT_LOCATION_LABEL, bag.zh_hk)).toBe(
      '你附近有 2 位工作者',
    )
    expect(formatWorkersListTitle(2, URL_SEEDED_AREA_LABEL, bag.zh_hk)).toBe(
      '此區域附近有 2 位工作者',
    )
    expect(formatWorkersListTitle(2, 'London', bag.zh_hk)).toBe(
      '倫敦附近有 2 位工作者',
    )
  })

  it('the distance filter, in miles like the cards (FE-675)', () => {
    expect(workersDistanceLabel(10, bag.en)).toBe('10 miles')
    expect(workersDistanceLabel(1, bag.en)).toBe('1 mile')
    expect(workersDistanceLabel(50, bag.zh_hk)).toBe('50 英里')
    expect(workersDistanceLabel(1, bag.zh_hk)).toBe('1 英里')
    for (const copy of [bag.en, bag.zh_hk]) {
      expect(copy.distanceValue).not.toMatch(/km|公里/)
    }
  })

  it('the Area field and the empty card name Slashie’s own places in their language (FE-675)', () => {
    const field = (label: string) => [
      workersAreaFieldText(label, bag.en),
      workersAreaFieldText(label, bag.zh_hk),
    ]
    expect(field(CURRENT_LOCATION_LABEL)).toEqual([
      'Current location',
      '目前位置',
    ])
    expect(field(URL_SEEDED_AREA_LABEL)).toEqual(['Shared area', '此區域'])
    expect(field('London')).toEqual(['London', '倫敦'])
    expect(field('Camden')).toEqual(['Camden', 'Camden'])
    expect(workersCoverAreaLabel(CURRENT_LOCATION_LABEL, bag.en)).toBe(
      'your area',
    )
    expect(workersCoverAreaLabel('London', bag.zh_hk)).toBe('倫敦')
  })

  it('makes no claim about how many workers join', () => {
    expect(bag.en.emptyDescription).not.toMatch(/every week/i)
    expect(bag.zh_hk.emptyDescription).not.toMatch(/每週/)
  })

  it('the card reads Serves, Service area not set and the rating label from copy', () => {
    const card = readFileSync(
      join(dir, '../components/ui/WorkerSearchCard.tsx'),
      'utf8',
    )
    expect(card).toContain(
      'formatMessage(t.servesArea, { area: serviceAreaLabel })',
    )
    expect(card).toContain(': t.serviceAreaUnset\n')
    expect(card).toContain('label={t.rating}')
    expect(card).not.toMatch(/'Service area not set'|`Serves |"Worker rating"/)
    expect(bag.zh_hk.card.servesArea).toBe('服務{area}')
    expect(bag.zh_hk.card.rating).toBe('工作者評分')
  })
})
