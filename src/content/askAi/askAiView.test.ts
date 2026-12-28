import { describe, expect, it } from 'vitest'

import { getAskAiView } from './askAiView'

describe('getAskAiView', () => {
  it.each([
    ['switched off', false, true, true, 'askAi.off'],
    ['not known yet, or an API without it', undefined, true, true, 'askAi.off'],
    ['nobody signed in', true, false, false, 'askAi.off'],
    ['without Slashie Pro', true, true, false, 'askAi.locked'],
    ['with Slashie Pro', true, true, true, 'askAi.ready'],
  ] as const)('%s', (_, enabled, signedIn, hasPro, view) => {
    expect(getAskAiView({ enabled, signedIn, hasPro })).toBe(view)
  })
})
