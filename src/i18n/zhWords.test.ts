import { describe, expect, it } from 'vitest'

import { copyStrings, linesMatching } from './copyStrings.testing'

/**
 * Written Chinese everywhere (Ryan, 24 Dec 2026, FE-681) and one word per
 * thing (FE-484). The list lives in the wiki's Foundations-Words page.
 */
describe('zh-HK copy', () => {
  const strings = copyStrings('zh_hk')

  it('finds the copy', () => {
    expect(strings.length).toBeGreaterThan(1000)
  })

  it('is written Chinese, not spoken Cantonese', () => {
    const spoken =
      /[喺嘅咗唔睇吓搵哋啲嚟冇佢揀畀俾乜咁嗰]|呢(度|個|一|啲|種|次|位)|點(樣|解)|而家|依家|先會|(查看|完成)同/
    expect(linesMatching(strings, spoken)).toEqual([])
  })

  it.each([
    ['顧客', /客戶/],
    ['預約', /預訂/],
    ['舉報', /檢舉/],
    ['核實', /核查/],
    ['收件匣', /收件箱/],
    ['選填', /可選(填|）|，|$)/],
    ['這裡', /這裏/],
    ['上門', /到府/],
    ['發佈', /發布/],
    ['甚麼', /什麼/],
    ['身份', /身分/],
    ['再試', /重試/],
    ['郵遞區號', /郵政編碼|郵編/],
  ])('says %s, and not its second word', (_word, second) => {
    expect(linesMatching(strings, second)).toEqual([])
  })

  it('sends (傳送) quotes, messages and requests; 送出 is for reports and reviews', () => {
    const sends = strings.filter(({ text }) => !/舉報|評價/.test(text))
    expect(linesMatching(sends, /送出|發送/)).toEqual([])
  })

  it('says 再試一次, unless it names a wait', () => {
    const now = strings.map(({ where, text }) => ({
      where,
      text: text.replace(
        /(稍後|秒後|\{time\}後|小時後|明天|稍等片刻|幾分鐘|可以)再試/g,
        '',
      ),
    }))
    expect(linesMatching(now, /再試(?!一次)/)).toEqual([])
  })
})
