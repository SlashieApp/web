import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import messages from '@/app/(marketing)/i11n.json'
import taskBag from '@/app/(task)/tasks/[slug]/i11n.json'
import modalBag from '@/ui/Modal/i11n.json'
import safetyBag from '@/ui/SafetyNotice/i11n.json'

import { buildHeroStageCopy } from './heroStageCopy'

const read = (name: string) =>
  readFileSync(
    join(
      process.cwd(),
      'src/app/(marketing)/components/ui/landing/stage',
      name,
    ),
    'utf8',
  ).replace(/\/\*[\s\S]*?\*\//g, '')

const css = read('heroStage.css')
/** The look every scene shares: the kit's tokens, set from the SDL's. */
const look = read('stageLook.css')

describe("the hero scene's stylesheet", () => {
  it("switches designs by the scene's own width, not the window's", () => {
    const queries = css.match(/@(media|container)[^{]+/g) ?? []
    expect(queries.map((query) => query.trim())).toEqual([
      '@container sh-hosts (width >= 58rem)',
    ])
  })

  it("bleeds the phone design over the page's own gutter", () => {
    expect(css).toContain(
      'margin-inline: calc(-1 * var(--chakra-spacing-page-gutter))',
    )
  })

  it('has no nested rules, which older Safari drops whole', () => {
    // A style rule inside a style rule (CSS nesting) is ignored before Safari
    // 17.2: the scene would lose its layout there. At-rules may hold rules.
    const open: boolean[] = []
    let prelude = ''
    const nested: string[] = []
    for (const char of css) {
      if (char === '{') {
        const atRule = prelude.trim().startsWith('@')
        if (!atRule && open.some((isAtRule) => !isAtRule)) {
          nested.push(prelude.trim())
        }
        open.push(atRule)
        prelude = ''
      } else if (char === '}') {
        open.pop()
        prelude = ''
      } else if (char === ';') prelude = ''
      else prelude += char
    }
    expect(open).toEqual([])
    expect(nested).toEqual([])
  })

  it('takes its colours from the look tokens', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(look).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(look).toContain('--ss-accent: var(--chakra-colors-action-primary)')
    // Ink on green is dark, never white.
    expect(look).toContain('--sh-ink: var(--chakra-colors-text-on-green)')
  })
})

describe("the hero scene's copy", () => {
  const built = [
    buildHeroStageCopy(messages.en.landing.heroStage, 'en'),
    buildHeroStageCopy(messages.zh_hk.landing.heroStage, 'zh-hk'),
  ] as const

  it("says what the task page says, from the task page's own words", () => {
    // The demo must look like the product (FE-542): its labels are the task
    // page's and the accept dialog's strings, never a copy of them.
    const [en, zh] = built
    expect(en.ui.open).toBe(taskBag.en.statusPill.OPEN)
    expect(en.ui.booked).toBe(taskBag.en.statusPill.AWARDED)
    expect(en.ui.quotesMany).toBe(taskBag.en.quotes.count)
    expect(en.ui.bookedHeadline).toBe(taskBag.en.summary.ownerBookedHeadline)
    expect(en.ui.stageJobDay).toBe(taskBag.en.booking.stages.jobDay)
    expect(en.ui.accept).toBe(taskBag.en.quotes.card.accept)
    expect(en.ui.acceptTitle).toBe(safetyBag.en.acceptTitle)
    expect(zh.ui.open).toBe(taskBag.zh_hk.statusPill.OPEN)
    expect(zh.ui.acceptQuote).toBe(safetyBag.zh_hk.acceptCta)
    expect(zh.ui.cancel).toBe(modalBag.zh_hk.cancel)
    for (const copy of built) {
      for (const [key, value] of Object.entries(copy.ui)) {
        expect(value.trim(), key).not.toBe('')
      }
    }
  })

  it('has the button the page has once a quote is in, never Preview', () => {
    // FE-712: the customer's main button counts the quotes, one or many.
    const [en, zh] = built
    expect(en.ui.viewQuote).toBe(taskBag.en.cta.viewQuote)
    expect(en.ui.compareQuotes).toBe(taskBag.en.cta.compareQuotes)
    expect(zh.ui.viewQuote).toBe(taskBag.zh_hk.cta.viewQuote)
    expect(zh.ui.compareQuotes).toBe(taskBag.zh_hk.cta.compareQuotes)
    for (const copy of built) {
      expect(copy.ui.compareQuotes).toContain('{count}')
      // "View 1 quote" is only for one: every task has a quote from the start
      for (const task of copy.tasks) expect(task.base).toHaveLength(1)
    }
  })

  it('wears the tag the phone demos wear, in both languages', () => {
    const [en, zh] = built
    expect(en.exampleTag).toBe('Example')
    expect(en.exampleTag).toBe(messages.en.landing.phone.exampleTag)
    expect(zh.exampleTag).toBe('例子')
    expect(zh.exampleTag).toBe(messages.zh_hk.landing.phone.exampleTag)
  })

  it('has what the script plays, in both languages', () => {
    for (const copy of built) {
      // Two quotes arrive on the first task beside one already there, and one
      // on the second.
      expect(copy.tasks).toHaveLength(2)
      const [first, second] = copy.tasks
      expect(first?.base).toHaveLength(1)
      expect(first?.pulses).toHaveLength(2)
      expect(second?.base).toHaveLength(1)
      expect(second?.pulses).toHaveLength(1)
      for (const task of copy.tasks) {
        // The window's address is the task's own
        expect(task.url).toMatch(/^slashie\.app\/tasks\/[a-z-]+$/)
        for (const quote of [...task.base, ...task.pulses]) {
          expect(quote.name.trim()).not.toBe('')
          expect(quote.slot.trim()).not.toBe('')
          expect(quote.price).toBeGreaterThan(0)
        }
      }
      expect(copy.sentQuote).toContain('{name}')
      expect(copy.label.trim()).not.toBe('')
    }
  })

  it('tells the same story in both languages', () => {
    const [en, zh] = built
    const numbers = (copy: typeof en) =>
      copy.tasks.map((task) => ({
        budget: task.budget,
        views: task.views,
        url: task.url,
        base: task.base.map((quote) => [quote.price, quote.minutes]),
        pulses: task.pulses.map((quote) => quote.price),
      }))
    expect(numbers(zh)).toEqual(numbers(en))
    expect(Object.keys(zh.ui).sort()).toEqual(Object.keys(en.ui).sort())
  })

  it('marks the newest quote Best match only when it is the lowest', () => {
    // Each new quote takes Best match and the green Accept from the last one:
    // it has to be the one a visitor would pick too.
    for (const copy of built) {
      for (const task of copy.tasks) {
        const prices = [...task.base, ...task.pulses].map(({ price }) => price)
        expect(prices).toEqual([...prices].sort((a, b) => b - a))
        expect(new Set(prices).size).toBe(prices.length)
      }
    }
  })

  it('books the best match: the lowest quote, at the budget', () => {
    for (const copy of built) {
      const [first] = copy.tasks
      if (!first) throw new Error('The scene has no first task')
      const accepted = first.pulses[first.pulses.length - 1]
      const others = [...first.base, ...first.pulses.slice(0, -1)]
      expect(accepted?.price).toBe(first.budget)
      for (const quote of others) {
        expect(quote.price).toBeGreaterThan(accepted?.price ?? 0)
      }
    }
  })
})
