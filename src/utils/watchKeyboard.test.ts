import { describe, expect, it } from 'vitest'

import { type ScreenReading, keyboardState } from './watchKeyboard'

/** An iPhone held upright with nothing open. */
const PHONE: ScreenReading = {
  windowHeight: 664,
  fullHeight: 664,
  visible: { height: 664, top: 0, scale: 1 },
  typingByTouch: false,
}
const read = (change: Partial<ScreenReading>) =>
  keyboardState({ ...PHONE, ...change })

describe('keyboardState', () => {
  it('is closed at rest, with or without a field in focus', () => {
    expect(read({})).toEqual({ open: false, tight: false, covers: 0 })
    expect(read({ typingByTouch: true }).open).toBe(false)
    expect(read({ visible: null }).open).toBe(false)
  })

  it('iPhone: the keyboard lies over the window, and the bars rise by it', () => {
    const visible = { height: 328, top: 0, scale: 1 }
    expect(read({ visible, typingByTouch: true })).toEqual({
      open: true,
      tight: false,
      covers: 336,
    })
  })

  it('iPhone: covers less once Safari has slid the page up', () => {
    const at = (top: number) =>
      read({ visible: { height: 328, top, scale: 1 }, typingByTouch: true })
    expect(at(100)).toEqual({ open: true, tight: false, covers: 236 })
    // Slid all the way, the window's foot is on the keyboard: still open.
    expect(at(336)).toEqual({ open: true, tight: false, covers: 0 })
  })

  it('Android: the window itself gets shorter, so nothing has to rise', () => {
    expect(
      read({
        windowHeight: 390,
        visible: { height: 390, top: 0, scale: 1 },
        typingByTouch: true,
      }),
    ).toEqual({ open: true, tight: false, covers: 0 })
  })

  it('a short window with no field in focus is just a short window', () => {
    expect(
      read({ windowHeight: 390, visible: { height: 390, top: 0, scale: 1 } })
        .open,
    ).toBe(false)
  })

  it('ignores what is shorter than a keyboard: a toolbar, an iPad strip', () => {
    expect(
      read({
        visible: { height: 580, top: 0, scale: 1 },
        typingByTouch: true,
      }),
    ).toEqual({ open: false, tight: false, covers: 0 })
    expect(read({ windowHeight: 600, typingByTouch: true }).open).toBe(false)
  })

  it('ignores a page zoomed in with two fingers', () => {
    expect(read({ visible: { height: 332, top: 80, scale: 2 } })).toMatchObject(
      { open: false, covers: 0 },
    )
  })

  it('is tight when the keyboard leaves room for the field alone', () => {
    // A phone on its side, both kinds.
    expect(
      read({
        windowHeight: 340,
        fullHeight: 340,
        visible: { height: 140, top: 0, scale: 1 },
        typingByTouch: true,
      }),
    ).toEqual({ open: true, tight: true, covers: 200 })
    expect(
      read({
        windowHeight: 170,
        fullHeight: 360,
        visible: { height: 170, top: 0, scale: 1 },
        typingByTouch: true,
      }),
    ).toEqual({ open: true, tight: true, covers: 0 })
  })
})
