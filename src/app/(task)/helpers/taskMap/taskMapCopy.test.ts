import { describe, expect, it } from 'vitest'

import {
  CURRENT_LOCATION_LABEL,
  DEFAULT_BROWSE_REFERENCE,
  URL_SEEDED_AREA_LABEL,
} from '../browseReferenceLocation'
import { searchPinLabel, taskMapBag } from './taskMapCopy'

const { en, zh_hk: zh } = taskMapBag

describe('searchPinLabel (FE-675)', () => {
  it('says "You" only to someone who shared their location', () => {
    const shared = {
      label: CURRENT_LOCATION_LABEL,
      source: 'geolocation',
    } as const
    expect(searchPinLabel(shared, en)).toBe('You')
    expect(searchPinLabel(shared, zh)).toBe('你')
  })

  it('names London for a first visit, in the reader’s language', () => {
    expect(searchPinLabel(DEFAULT_BROWSE_REFERENCE, en)).toBe('London')
    expect(searchPinLabel(DEFAULT_BROWSE_REFERENCE, zh)).toBe('倫敦')
  })

  it('names the area they searched, by the first part of its address', () => {
    expect(
      searchPinLabel(
        {
          label: 'Camden Town, London, England, United Kingdom',
          source: 'manual',
        },
        en,
      ),
    ).toBe('Camden Town')
    expect(searchPinLabel({ label: 'Brixton', source: 'preferred' }, zh)).toBe(
      'Brixton',
    )
  })

  it('says "This area" when the place has no name', () => {
    for (const label of [URL_SEEDED_AREA_LABEL, '51.507, -0.128', '']) {
      expect(searchPinLabel({ label, source: 'manual' }, en)).toBe('This area')
      expect(searchPinLabel({ label, source: 'manual' }, zh)).toBe('此區域')
    }
  })
})
