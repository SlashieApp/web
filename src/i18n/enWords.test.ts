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
    // The button's name has a capital. "Couldn’t sign in with Google" is ours.
    const ours = strings.map(({ where, text }) => ({
      where,
      text: text.replace(/Sign in with (Apple|Google)/g, ''),
    }))
    expect(linesMatching(ours, /\bsign(ed|ing|s)?[ -](in|out)\b/i)).toEqual([])
  })

  it.each([
    ['customer', /\b(clients?|owners?|posters?)\b/i],
    ['posted', /\bhosted\b/i],
    // A failure line says "Couldn't", then what to do next.
    ["couldn't", /\b(could not|unable to|failed to)\b/i],
    ["can't", /\bcannot\b/i],
    ['a plain request', /\bplease\b/i],
    ['try again', /\bretry(ing)?\b/i],
  ])('says %s, not a second word for it (FE-750)', (_word, retired) => {
    expect(linesMatching(strings, retired)).toEqual([])
  })
})
