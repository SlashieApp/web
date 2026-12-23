import { describe, expect, it } from 'vitest'

import {
  EMPTY_EXACT_ADDRESS,
  formatExactAddress,
  isMapLabel,
  isUkPostcode,
  parseExactAddress,
  withPinAddress,
} from './exactAddress'

describe('parseExactAddress', () => {
  it('splits a Mapbox label into line, city, county and postcode', () => {
    expect(
      parseExactAddress(
        '12 Clarendon Road, Watford, Hertfordshire, WD17 1JJ, United Kingdom',
      ),
    ).toEqual({
      addressLine1: '12 Clarendon Road',
      addressLine2: '',
      city: 'Watford',
      county: 'Hertfordshire',
      postcode: 'WD17 1JJ',
    })
  })

  it('keeps a flat as line 2', () => {
    expect(
      parseExactAddress(
        'Flat 2, 12 Clarendon Road, Watford, WD17 1JJ, United Kingdom',
      ),
    ).toEqual({
      addressLine1: 'Flat 2',
      addressLine2: '12 Clarendon Road',
      city: 'Watford',
      county: '',
      postcode: 'WD17 1JJ',
    })
  })

  it('reads a city written in the same segment as the postcode', () => {
    expect(parseExactAddress('12 Example Street, London SW1A 1AA')).toEqual({
      addressLine1: '12 Example Street',
      addressLine2: '',
      city: 'London',
      county: '',
      postcode: 'SW1A 1AA',
    })
  })

  it('reads the town after a postcode that comes first, as a postcode search labels it', () => {
    expect(
      parseExactAddress(
        'WD17 1JJ, Watford, Hertfordshire, England, United Kingdom',
      ),
    ).toEqual({
      addressLine1: '',
      addressLine2: '',
      city: 'Watford',
      county: 'Hertfordshire',
      postcode: 'WD17 1JJ',
    })
    // What follows a postcode anywhere else is still left out.
    expect(
      parseExactAddress('12 Example Street, London, SW1A 1AA, side gate').city,
    ).toBe('London')
    expect(
      parseExactAddress('12 Example Street, London, SW1A 1AA, side gate')
        .county,
    ).toBe('')
  })

  it('keeps a one-line address as line 1', () => {
    expect(parseExactAddress('12 Example Street')).toEqual({
      addressLine1: '12 Example Street',
      addressLine2: '',
      city: '',
      county: '',
      postcode: '',
    })
  })
})

describe('formatExactAddress', () => {
  it('joins the filled parts and skips the empty ones', () => {
    expect(
      formatExactAddress({
        addressLine1: '12 Clarendon Road',
        addressLine2: '',
        city: 'Watford',
        county: 'Hertfordshire',
        postcode: 'WD17 1JJ',
      }),
    ).toBe('12 Clarendon Road, Watford, Hertfordshire, WD17 1JJ')
  })
})

describe('isUkPostcode', () => {
  it('accepts a postcode with or without the space', () => {
    expect(isUkPostcode('SW1A 1AA')).toBe(true)
    expect(isUkPostcode('sw1a1aa')).toBe(true)
    expect(isUkPostcode('Watford')).toBe(false)
  })
})

describe('isMapLabel', () => {
  it('tells a label from the map from the words someone searched with', () => {
    expect(
      isMapLabel('12 Clarendon Road, Watford, WD17 1JJ, United Kingdom'),
    ).toBe(true)
    expect(isMapLabel('Watford, Hertfordshire, England')).toBe(true)
    expect(isMapLabel('12 clarendon rd')).toBe(false)
    expect(isMapLabel('wales')).toBe(false)
    expect(isMapLabel('')).toBe(false)
  })
})

describe('withPinAddress', () => {
  const typed = {
    addressLine1: 'Flat 2',
    addressLine2: '',
    city: '',
    county: 'Surrey',
    postcode: '',
  }

  it('a street address replaces every part', () => {
    expect(
      withPinAddress(
        typed,
        '12 Clarendon Road, Watford, WD17 1JJ, United Kingdom',
      ),
    ).toEqual({
      addressLine1: '12 Clarendon Road',
      addressLine2: '',
      city: 'Watford',
      county: '',
      postcode: 'WD17 1JJ',
    })
  })

  it('a town or a postcode fills the parts it has and leaves the rest', () => {
    expect(
      withPinAddress(typed, 'WD17 1JJ, Watford, England, United Kingdom'),
    ).toEqual({
      addressLine1: 'Flat 2',
      addressLine2: '',
      city: 'Watford',
      county: 'Surrey',
      postcode: 'WD17 1JJ',
    })
    expect(withPinAddress(EMPTY_EXACT_ADDRESS, '')).toEqual(EMPTY_EXACT_ADDRESS)
  })
})
