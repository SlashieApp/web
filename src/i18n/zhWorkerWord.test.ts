import { describe, expect, it } from 'vitest'

import { copyStrings } from './copyStrings.testing'

/**
 * zh-HK calls a worker 工作者, not the English word (FE-572). `{worker}`
 * placeholders are names filled in at run time. 師傅 is allowed in trade
 * titles only (Ryan, 16 Nov): worker setup's trade nouns (水喉師傅, 雜工師傅)
 * and the headline examples that quote one. Never as the general word.
 */
describe('zh-HK copy names workers 工作者', () => {
  const strings = copyStrings('zh_hk', { legal: true }).filter(({ text }) =>
    /[一-鿿]/.test(text),
  )

  it('finds the copy', () => {
    expect(strings.length).toBeGreaterThan(100)
  })

  it('never uses the English word "worker"', () => {
    const english = strings.filter(({ text }) =>
      /\bworkers?\b/i.test(text.replace(/\{[^}]+\}/g, '')),
    )
    expect(english).toEqual([])
  })

  it('uses 師傅 only in trade titles', () => {
    const tradeTitle = (where: string) =>
      /worker\/setup\/i11n\.json zh_hk\.(trades\.[^.]+\.noun|fields\.headlinePlaceholder|errors\.headlineOneWord)$/.test(
        where,
      )
    const elsewhere = strings.filter(
      ({ where, text }) => text.includes('師傅') && !tradeTitle(where),
    )
    expect(elsewhere).toEqual([])
    // The trade titles are still there (the exception is used, not stale).
    expect(
      strings.filter(
        ({ where, text }) => text.includes('師傅') && tradeTitle(where),
      ).length,
    ).toBeGreaterThan(5)
  })
})
