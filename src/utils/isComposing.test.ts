import type { KeyboardEvent } from 'react'
import { describe, expect, it } from 'vitest'

import { isComposing } from './isComposing'

const key = (composing: boolean, keyCode: number) =>
  ({
    nativeEvent: { isComposing: composing },
    keyCode,
  }) as unknown as KeyboardEvent

describe('isComposing', () => {
  it('is true while a word is being written', () => {
    expect(isComposing(key(true, 229))).toBe(true)
    expect(isComposing(key(true, 13))).toBe(true)
  })

  it('is true for the Enter Safari sends just after the word', () => {
    expect(isComposing(key(false, 229))).toBe(true)
  })

  it('is false for an Enter of its own', () => {
    expect(isComposing(key(false, 13))).toBe(false)
  })
})
