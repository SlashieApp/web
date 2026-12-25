import { describe, expect, it } from 'vitest'

import {
  STARTER_TASK_CATEGORIES,
  TASK_CATEGORIES_MAX,
  addTaskCategories,
  savedTaskCategories,
  shownTaskCategory,
  suggestedTaskCategories,
  taskCategoriesSchema,
  taskCategoriesSummary,
  taskCategoryLabels,
  taskCategoryPins,
  typedTaskCategories,
} from './taskCategories'

describe('task categories (BE-79)', () => {
  it('labels open strings and legacy codes', () => {
    expect(taskCategoryLabels(['TECH_SETUP', 'Dog walking', ' '])).toEqual([
      'Tech setup',
      'Dog walking',
    ])
    expect(taskCategoryLabels(null)).toEqual([])
  })

  it('summarises with a +N overflow', () => {
    expect(taskCategoriesSummary(['Cleaning'])).toBe('Cleaning')
    expect(taskCategoriesSummary(['Cleaning', 'Moving', 'Painting'])).toBe(
      'Cleaning +2',
    )
    expect(taskCategoriesSummary(['Cleaning', 'Moving', 'Painting'], 2)).toBe(
      'Cleaning, Moving +1',
    )
    expect(taskCategoriesSummary([])).toBeNull()
  })
})

describe('addTaskCategories', () => {
  it('normalises, splits on commas and skips duplicates ignoring case', () => {
    expect(
      addTaskCategories(['Cleaning'], '  dog   walking , cleaning,'),
    ).toEqual({ categories: ['Cleaning', 'dog walking'] })
  })

  it('stops at the API limits', () => {
    const full = Array.from({ length: TASK_CATEGORIES_MAX }, (_, i) => `C${i}`)
    expect(addTaskCategories(full, 'One more').error).toBe('tooMany')
    expect(addTaskCategories([], 'x'.repeat(65)).error).toBe('tooLong')
  })
})

describe('taskCategoryPins', () => {
  it('keeps a chosen suggestion in place and lists typed ones after', () => {
    const pins = taskCategoryPins(
      ['Dog walking'],
      ['Moving', 'Dog walking', 'Roofing'],
    )
    expect(pins.suggestions.slice(0, 2)).toEqual(['Dog walking', 'Cleaning'])
    expect(pins.suggestions).toContain('Moving')
    expect(pins.custom).toEqual(['Roofing'])
  })
})

describe('a starter saved as its Chinese word (FE-755)', () => {
  it('is that starter in a form, once', () => {
    expect(savedTaskCategories(['清潔', 'Roofing', 'cleaning'])).toEqual([
      'Cleaning',
      'Roofing',
    ])
    expect(savedTaskCategories(['遛狗', '清潔窗戶'])).toEqual([
      '遛狗',
      '清潔窗戶',
    ])
  })

  it('is one pin with that starter when it is popular', () => {
    const { suggestions } = taskCategoryPins(['遛狗', '清潔', 'Cleaning'], [])
    expect(suggestions.slice(0, 3)).toEqual(['遛狗', 'Cleaning', 'Moving'])
    expect(suggestions).toHaveLength(STARTER_TASK_CATEGORIES.length + 1)
  })
})

describe('suggestedTaskCategories', () => {
  it('puts popular first, adds starters, hides added, dedupes', () => {
    const out = suggestedTaskCategories(['Dog walking', 'cleaning'], ['Moving'])
    expect(out.slice(0, 2)).toEqual(['Dog walking', 'cleaning'])
    expect(out).not.toContain('Cleaning')
    expect(out).not.toContain('Moving')
    expect(out).toContain('Plumbing')
  })
})

describe('taskCategoriesSchema', () => {
  it('needs 1 to 10 categories', () => {
    expect(taskCategoriesSchema.safeParse([]).success).toBe(false)
    expect(taskCategoriesSchema.safeParse(['Cleaning']).success).toBe(true)
  })
})

describe('shownTaskCategory (FE-755)', () => {
  it('reads the eight in Chinese', () => {
    expect(
      STARTER_TASK_CATEGORIES.map((name) => shownTaskCategory(name, 'zh-hk')),
    ).toEqual(['清潔', '搬運', '維修', '水喉', '電工', '園藝', '油漆', '組裝'])
  })

  it('ignores case and spaces around, so the old codes are the same two', () => {
    for (const saved of [' cleaning ', 'CLEANING']) {
      expect(shownTaskCategory(saved, 'zh-hk')).toBe('清潔')
    }
    expect(shownTaskCategory('MOVING', 'zh-hk')).toBe('搬運')
  })

  it('leaves every other word as it is, and English as saved', () => {
    for (const saved of [
      'Dog walking',
      'Handyman',
      'Cleaning windows',
      'DIY',
    ]) {
      expect(shownTaskCategory(saved, 'zh-hk')).toBe(saved)
    }
    for (const saved of [...STARTER_TASK_CATEGORIES, ' moving ', 'CLEANING']) {
      expect(shownTaskCategory(saved, 'en')).toBe(saved)
    }
  })

  it('keeps a starter in English beside its own Chinese word', () => {
    const saved = ['Cleaning', '清潔', 'Moving']
    expect(
      saved.map((category) => shownTaskCategory(category, 'zh-hk', saved)),
    ).toEqual(['Cleaning', '清潔', '搬運'])
    expect(taskCategoriesSummary(saved, 3, 'zh-hk')).toBe(
      'Cleaning、清潔、搬運',
    )
  })

  it('lists several with the mark of the language', () => {
    const saved = ['Cleaning', 'Moving', 'Roofing']
    expect(taskCategoriesSummary(saved, 2, 'zh-hk')).toBe('清潔、搬運 +1')
    expect(taskCategoriesSummary(saved, 2, 'en')).toBe('Cleaning, Moving +1')
  })
})

describe('typedTaskCategories (FE-755)', () => {
  const saved = (raw: string, locale: 'en' | 'zh-hk', current: string[] = []) =>
    addTaskCategories(current, typedTaskCategories(raw, locale)).categories

  it('saves the English word for the Chinese one, also in a list', () => {
    for (const locale of ['en', 'zh-hk'] as const) {
      expect(saved('清潔, 水喉，電工、遛狗', locale)).toEqual([
        'Cleaning',
        'Plumbing',
        'Electrical',
        '遛狗',
      ])
    }
  })

  it('does not add one that is already chosen', () => {
    expect(saved('清潔', 'zh-hk', ['Cleaning'])).toEqual(['Cleaning'])
  })

  it('takes the English word as the starter on a Chinese page only', () => {
    expect(saved('gardening', 'zh-hk')).toEqual(['Gardening'])
    expect(saved('gardening', 'en')).toEqual(['gardening'])
  })
})
