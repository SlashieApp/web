import { describe, expect, it } from 'vitest'

import { copyStrings, linesMatching } from './copyStrings.testing'

/**
 * One English word per thing. The list lives in the wiki's Foundations-Words
 * page; the Chinese half is `zhWords.test.ts`.
 */
describe('English copy', () => {
  const strings = copyStrings('en')

  it('finds the copy', () => {
    expect(strings.length).toBeGreaterThan(1000)
  })

  it("says log in and log out; sign in is only Apple's and Google's button (FE-695)", () => {
    const ours = strings.map(({ where, text }) => ({
      where,
      text: text.replace(/sign in with (Apple|Google)/gi, ''),
    }))
    expect(linesMatching(ours, /\bsign(ed|ing|s)?[ -](in|out)\b/i)).toEqual([])
  })
})
