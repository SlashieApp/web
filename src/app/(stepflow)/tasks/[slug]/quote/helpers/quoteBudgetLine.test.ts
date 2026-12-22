import { Currency, TaskBudgetUnit } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import bag from '../i11n.json'
import { quoteBudgetLine } from './quoteBudgetLine'

const fixed = (amount: number) => ({
  amount,
  currency: Currency.Gbp,
  unit: TaskBudgetUnit.Total,
})

describe('the line under the price', () => {
  it('says how far the price is from a fixed budget', () => {
    expect(quoteBudgetLine(85, fixed(120), bag.en.price)).toBe(
      '£35 under their £120 budget',
    )
    expect(quoteBudgetLine(135, fixed(120), bag.en.price)).toBe(
      '£15 over their £120 budget',
    )
    expect(quoteBudgetLine(120, fixed(120), bag.en.price)).toBe(
      'Matches their £120 budget',
    )
  })

  it('says the same in Chinese', () => {
    expect(quoteBudgetLine(85, fixed(120), bag.zh_hk.price)).toBe(
      '比顧客的 £120 預算低 £35',
    )
    expect(quoteBudgetLine(135, fixed(120), bag.zh_hk.price)).toBe(
      '比顧客的 £120 預算高 £15',
    )
    expect(quoteBudgetLine(120, fixed(120), bag.zh_hk.price)).toBe(
      '與顧客的 £120 預算相同',
    )
  })

  it('counts the pence', () => {
    expect(quoteBudgetLine(61.5, fixed(62), bag.en.price)).toBe(
      '£0.50 under their £62 budget',
    )
    expect(quoteBudgetLine(0.3, fixed(0.1 + 0.2), bag.en.price)).toBe(
      'Matches their £0.30 budget',
    )
  })

  it('compares nothing it can’t compare fairly', () => {
    expect(quoteBudgetLine(null, fixed(120), bag.en.price)).toBeNull()
    expect(quoteBudgetLine(85, null, bag.en.price)).toBeNull()
    for (const unit of [
      TaskBudgetUnit.PerHour,
      TaskBudgetUnit.PerDay,
      TaskBudgetUnit.PerItem,
      TaskBudgetUnit.Custom,
    ]) {
      expect(
        quoteBudgetLine(85, { amount: 20, unit }, bag.en.price),
        unit,
      ).toBeNull()
    }
  })
})
