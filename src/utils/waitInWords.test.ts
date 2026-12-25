import { describe, expect, it } from 'vitest'

import { waitInWords } from './waitInWords'

describe('waitInWords', () => {
  it.each([
    [1, '1 second', '1 秒'],
    [90, '90 seconds', '90 秒'],
    [91, '2 minutes', '2 分鐘'],
    [5400, '90 minutes', '90 分鐘'],
    [5401, '2 hours', '2 小時'],
    [86307, '24 hours', '24 小時'],
  ])('says %i seconds as %s and %s', (seconds, en, zh) => {
    expect(waitInWords(seconds, 'en')).toBe(en)
    expect(waitInWords(seconds, 'zh-hk')).toBe(zh)
  })
})
