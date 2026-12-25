import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { PHONE_SCREEN_MQ } from '@/theme/breakpoints'

import { TOUCH_PHONE_MQ } from './touchMobileDevice'

describe('TOUCH_PHONE_MQ', () => {
  // Which screens are that small: `theme/breakpoints.test`.
  it('is a finger with no mouse, on a screen as small as a phone', () => {
    expect(TOUCH_PHONE_MQ).toBe(
      `(any-pointer: coarse) and (not (any-pointer: fine)) and (${PHONE_SCREEN_MQ})`,
    )
  })

  it('never reads the browser name', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/app/(task)/helpers/touchMobileDevice.ts'),
      'utf8',
    )
    expect(source).not.toContain('navigator')
  })
})
