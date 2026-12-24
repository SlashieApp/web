import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { TOUCH_PHONE_MQ } from './touchMobileDevice'

describe('TOUCH_PHONE_MQ', () => {
  it('is a finger with no mouse, on a screen as narrow or as short as a phone', () => {
    expect(TOUCH_PHONE_MQ).toBe(
      '(any-pointer: coarse) and (not (any-pointer: fine)) and ((width < 48em) or ((height < 30em) and (width < 64em)))',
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
