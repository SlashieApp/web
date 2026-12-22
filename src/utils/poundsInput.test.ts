import { describe, expect, it } from 'vitest'

import {
  cleanPoundsText,
  parsePoundsText,
  poundsText,
  steppedPounds,
} from './poundsInput'

describe('a typed price', () => {
  it('keeps digits, points and commas, and drops the rest', () => {
    expect(cleanPoundsText('£85')).toBe('85')
    expect(cleanPoundsText('£1,500.50')).toBe('1,500.50')
    expect(cleanPoundsText('about 85 quid')).toBe('85')
    expect(cleanPoundsText('-5')).toBe('5')
    expect(cleanPoundsText('1e5')).toBe('15')
  })

  it('reads pounds and pence', () => {
    expect(parsePoundsText('85')).toBe(85)
    expect(parsePoundsText('61.50')).toBe(61.5)
    expect(parsePoundsText('61.5')).toBe(61.5)
    expect(parsePoundsText('.50')).toBe(0.5)
    expect(parsePoundsText('0.01')).toBe(0.01)
    expect(parsePoundsText('085')).toBe(85)
  })

  it('reads the amount while a point or a comma has just been typed', () => {
    expect(parsePoundsText('85.')).toBe(85)
    expect(parsePoundsText('85,')).toBe(85)
  })

  it('a comma before three digits is thousands', () => {
    expect(parsePoundsText('1,500')).toBe(1500)
    expect(parsePoundsText('12,500.50')).toBe(12500.5)
    expect(parsePoundsText('1,250,000')).toBe(1250000)
  })

  it('a comma before one or two digits is pence, not thousands', () => {
    expect(parsePoundsText('85,50')).toBe(85.5)
    expect(parsePoundsText('85,5')).toBe(85.5)
  })

  it('is no price when it is empty, zero or not one number', () => {
    for (const text of [
      '',
      '  ',
      '.',
      ',',
      '0',
      '0.00',
      '85.555',
      '1.2.3',
      '1,5000',
      '1500,000',
      '1.500,50',
    ]) {
      expect(parsePoundsText(text), text).toBeNull()
    }
  })

  it('goes back into the field whole, or with both pence digits', () => {
    expect(poundsText(85)).toBe('85')
    expect(poundsText(61.5)).toBe('61.50')
    expect(poundsText(1500)).toBe('1500')
    expect(poundsText(0)).toBe('')
    expect(poundsText(null)).toBe('')
    expect(poundsText(undefined)).toBe('')
    expect(poundsText(Number.NaN)).toBe('')
  })
})

describe('the minus and plus buttons', () => {
  it('move the amount by the step and keep its pence', () => {
    expect(steppedPounds('85', 5)).toBe(90)
    expect(steppedPounds('85', -5)).toBe(80)
    expect(steppedPounds('61.50', 5)).toBe(66.5)
    expect(steppedPounds('0.10', 5)).toBe(5.1)
  })

  it('never reach zero or below', () => {
    expect(steppedPounds('5', -5)).toBeNull()
    expect(steppedPounds('4', -5)).toBeNull()
    expect(steppedPounds('5.50', -5)).toBe(0.5)
  })

  it('plus on an empty field starts at the budget, or at one step', () => {
    expect(steppedPounds('', 5, 120)).toBe(120)
    expect(steppedPounds('', 5, null)).toBe(5)
    expect(steppedPounds('', 5)).toBe(5)
  })

  it('minus on an empty field does nothing', () => {
    expect(steppedPounds('', -5, 120)).toBeNull()
  })
})
