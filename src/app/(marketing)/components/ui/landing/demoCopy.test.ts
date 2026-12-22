import { describe, expect, it } from 'vitest'

import messages from '@/app/(marketing)/i11n.json'

const ENGLISH_MONTH =
  /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b/
const CHINESE_MONTH = /[\d一二三四五六七八九十]+\s*月/

/** Every string in a copy bag that names a month, as "where it is: what it says". */
function monthsIn(copy: unknown, path: string): string[] {
  if (typeof copy === 'string') {
    return ENGLISH_MONTH.test(copy) || CHINESE_MONTH.test(copy)
      ? [`${path}: ${copy}`]
      : []
  }
  if (typeof copy !== 'object' || copy === null) return []
  return Object.entries(copy).flatMap(([key, value]) =>
    monthsIn(value, `${path}.${key}`),
  )
}

/**
 * The landing's product demos (the phones and the hero's scene) show made-up
 * people, prices and dates (FE-678).
 */
describe("the landing demos' copy", () => {
  for (const locale of ['en', 'zh_hk'] as const) {
    const { phone, heroStage } = messages[locale].landing

    // A June date reads as stale for most of the year.
    it(`names no month (${locale})`, () => {
      expect([
        ...monthsIn(phone, 'phone'),
        ...monthsIn(heroStage, 'heroStage'),
      ]).toEqual([])
    })
  }

  it('has a word for the tag that marks a demo as made up', () => {
    expect(messages.en.landing.phone.exampleTag).toBe('Example')
    expect(messages.zh_hk.landing.phone.exampleTag).toBe('例子')
  })
})
