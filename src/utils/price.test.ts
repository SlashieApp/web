import { Currency } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import {
  formatBudgetAmount,
  formatGbpMajor,
  formatPencePrice,
  formatPrice,
  formatPriceAmount,
} from './price'

describe('formatGbpMajor', () => {
  it('formats whole pounds with a sterling sign and UK grouping', () => {
    expect(formatGbpMajor(0)).toBe('£0')
    expect(formatGbpMajor(150)).toBe('£150')
    expect(formatGbpMajor(1500)).toBe('£1,500')
  })

  it('rounds fractional pounds', () => {
    expect(formatGbpMajor(149.6)).toBe('£150')
  })
})

describe('a quote or agreed price shows pence only when it has any (FE-645)', () => {
  it('formatPrice', () => {
    expect(formatPrice({ amount: 61.5, currency: Currency.Gbp })).toBe('£61.50')
    expect(formatPrice({ amount: 85, currency: Currency.Gbp })).toBe('£85')
    expect(formatPrice({ amount: 0, currency: Currency.Gbp })).toBe('£0')
    expect(formatPrice({ amount: 1500.05, currency: Currency.Gbp })).toBe(
      '£1,500.05',
    )
    expect(formatPrice(null)).toBe('Open')
  })

  it('formatPencePrice takes pence', () => {
    expect(formatPencePrice(6150)).toBe('£61.50')
    expect(formatPencePrice(8500)).toBe('£85')
    expect(formatPencePrice(0)).toBe('£0')
  })

  it('a float that is a whole number of pounds stays whole', () => {
    expect(formatPriceAmount(84.999999)).toBe('£85')
    expect(formatPriceAmount(61.499999)).toBe('£61.50')
  })

  it('a budget stays in whole pounds', () => {
    expect(formatBudgetAmount({ amount: 61.5, currency: 'GBP' })).toBe('£62')
  })
})
