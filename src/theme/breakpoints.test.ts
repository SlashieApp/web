import { describe, expect, it } from 'vitest'

import {
  BREAKPOINT_PX,
  COMPACT_MQ,
  PHONE_MQ,
  PHONE_SCREEN_MQ,
  SHEET_MQ,
  SHORT_MQ,
  SHORT_PANEL_MQ,
  TABLET_MIN_PX,
  TABLET_MQ,
  WEB_MIN_PX,
  WEB_MQ,
  chakraBreakpoints,
} from './breakpoints'

/** Whether a window of this size matches a query of `width` and `height` ranges. */
function matches(query: string, width: number, height: number) {
  return query.split(/, | or /).some((option) =>
    option.split(' and ').every((part) => {
      const [, side, sign, em] =
        /\((width|height) (<|>=) ([\d.]+)em\)/.exec(part) ?? []
      const size = side === 'width' ? width : height
      const edge = Number(em) * 16
      return sign === '<' ? size < edge : size >= edge
    }),
  )
}

describe('theme breakpoints', () => {
  it('uses Chakra v3 lg (1024px) as the compact-to-web split', () => {
    expect(WEB_MIN_PX).toBe(1024)
    expect(TABLET_MIN_PX).toBe(768)
    // In em, so they move with the reader's text size as Chakra's `lg:` does.
    expect(WEB_MQ).toBe('(width >= 64em)')
    expect(TABLET_MQ).toBe('(width >= 48em)')
    expect(chakraBreakpoints.lg).toBe('1024px')
    expect(chakraBreakpoints.md).toBe('768px')
    expect(BREAKPOINT_PX.lg).toBe(WEB_MIN_PX)
  })

  it('has the other side of each split, with no gap or overlap', () => {
    expect(COMPACT_MQ).toBe('(width < 64em)')
    expect(PHONE_MQ).toBe('(width < 48em)')
  })

  it('makes a form a sheet on an upright phone only', () => {
    expect(matches(SHEET_MQ, 320, 568)).toBe(true)
    expect(matches(SHEET_MQ, 430, 932)).toBe(true)
    expect(matches(SHEET_MQ, 480, 900)).toBe(false)
    expect(matches(SHEET_MQ, 844, 390)).toBe(false)
  })

  it.each([
    ['a phone held sideways', 844, 390, false],
    ['the same with the browser bars showing', 844, 340, true],
    ['a small phone held sideways', 667, 375, true],
    ['1280 by 1024 zoomed in to 400%', 320, 256, true],
    ['an Android phone with its keyboard open', 390, 480, false],
    ['a small Android phone with its keyboard open', 360, 300, false],
    ['an upright phone', 390, 844, false],
    ['a laptop', 1280, 800, false],
  ])(
    '%s: a panel lets go of its bars: %s by %s, %s',
    (_, width, height, short) => {
      expect(matches(SHORT_PANEL_MQ, width, height)).toBe(short)
    },
  )

  it.each([
    ['a small phone', 320, 568, true],
    ['a phone', 390, 844, true],
    ['the widest phone', 440, 956, true],
    ['a phone held sideways', 844, 390, true],
    ['the widest phone held sideways', 956, 440, true],
    ['a small Android tablet', 600, 960, false],
    ['an iPad mini', 744, 1133, false],
    ['an iPad', 820, 1180, false],
    ['an iPad mini held sideways', 1133, 744, false],
    ['a low window on a laptop', 1280, 400, false],
  ])('%s: as small as a phone: %s by %s, %s', (_, width, height, small) => {
    expect(matches(PHONE_SCREEN_MQ, width, height)).toBe(small)
  })

  it('calls a phone held sideways a short window', () => {
    expect(matches(SHORT_MQ, 844, 390)).toBe(true)
    expect(matches(SHORT_MQ, 390, 844)).toBe(false)
    expect(matches(SHORT_MQ, 1280, 800)).toBe(false)
  })
})
