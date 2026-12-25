import { describe, expect, it } from 'vitest'

import { copyStrings, linesMatching } from './copyStrings.testing'

/**
 * Quote marks, dashes and dots in the copy (wiki: Foundations-Words). Terms,
 * Privacy and Cookies are left out of all but the dash: their text is dated.
 */
describe.each(['en', 'zh_hk'] as const)('marks in the %s copy', (language) => {
  const strings = copyStrings(language)

  it('uses curly quotes and apostrophes', () => {
    expect(linesMatching(strings, /['"]/)).toEqual([])
  })

  it('writes an ellipsis as one character', () => {
    expect(linesMatching(strings, /\.\.\./)).toEqual([])
  })

  it('does not use a hyphen as a dash', () => {
    expect(linesMatching(strings, /\s-{1,2}\s/)).toEqual([])
  })

  it('holds no em dash, legal pages included', () => {
    expect(linesMatching(copyStrings(language, { legal: true }), /—/)).toEqual(
      [],
    )
  })
})
