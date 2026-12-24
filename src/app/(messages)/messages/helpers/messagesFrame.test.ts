import { describe, expect, it } from 'vitest'

import { lastRowPb, rowPx } from './messagesFrame'

type Phone = Partial<Record<'left' | 'right' | 'bottom' | 'keyboard', number>>

/** Works a `max(...)` padding out on a phone with these insets, in px. */
function onPhone(value: string, phone: Phone): number {
  const inPx = value
    .replace(/\{spacing\.([\d.]+)\}/g, (_, step) => String(Number(step) * 4))
    .replace(/env\(safe-area-inset-(\w+), 0px\)/g, (_, side) =>
      String(phone[side as keyof Phone] ?? 0),
    )
    .replace('var(--rs-kb, 0px)', String(phone.keyboard ?? 0))
  const [, sizes] = inPx.match(/^max\((.*)\)$/) ?? []
  return Math.max(
    ...sizes.split(', ').map((size) => {
      const [length, less = 0] = size.split(' - ').map(Number)
      return length - less
    }),
  )
}

describe('rowPx', () => {
  it('is the row’s own space on an upright phone', () => {
    expect(onPhone(rowPx(4).base, {})).toBe(16)
  })

  it('clears the notch of a phone held sideways, whichever side it is on', () => {
    expect(onPhone(rowPx(4).base, { left: 59 })).toBe(59)
    expect(onPhone(rowPx(4).base, { right: 59 })).toBe(59)
  })

  it('leaves the notch to the page’s gutters from lg', () => {
    expect(rowPx(4).lg).toBe(4)
    expect(rowPx(4, 5).lg).toBe(5)
  })
})

describe('lastRowPb', () => {
  it('is the row’s own space where the phone has no home bar', () => {
    expect(onPhone(lastRowPb(3), {})).toBe(12)
    expect(onPhone(lastRowPb(1.5), {})).toBe(6)
  })

  it('clears the home bar', () => {
    expect(onPhone(lastRowPb(3), { bottom: 34 })).toBe(34)
    expect(onPhone(lastRowPb(1.5), { bottom: 21 })).toBe(21)
  })

  it('leaves no gap above a keyboard that covers the home bar', () => {
    expect(onPhone(lastRowPb(3), { bottom: 34, keyboard: 336 })).toBe(12)
  })
})
