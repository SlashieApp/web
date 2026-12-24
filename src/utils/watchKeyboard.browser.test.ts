import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  KEYBOARD_FRAME_ATTR,
  KEYBOARD_OPEN_ATTR,
  KEYBOARD_VAR,
} from '@/theme/safeArea'

import { watchKeyboard } from './watchKeyboard'

// What `<html>` says while a phone's keyboard opens and closes. The keyboard is
// faked by its two traces: an iPhone shows less of the window
// (`visualViewport`), and an Android phone makes the window itself shorter.

const root = document.documentElement
const visual = window.visualViewport as VisualViewport
const FULL = window.innerHeight

let stop: () => void
let field: HTMLInputElement

/** An iPhone's keyboard: `height` of the window is left, slid up by `top`. */
function show(height: number, top = 0) {
  Object.defineProperty(visual, 'height', { value: height, configurable: true })
  Object.defineProperty(visual, 'offsetTop', { value: top, configurable: true })
  visual.dispatchEvent(new Event('resize'))
}

/** An Android phone's keyboard: the window is `height` tall. */
function shrink(height: number) {
  Object.defineProperty(window, 'innerHeight', {
    value: height,
    configurable: true,
  })
  show(height)
  window.dispatchEvent(new Event('resize'))
}

/** What the page's styles read, once the watcher has looked. */
async function reported() {
  await new Promise((done) =>
    requestAnimationFrame(() => requestAnimationFrame(done)),
  )
  return {
    open: root.getAttribute(KEYBOARD_OPEN_ATTR),
    covers: root.style.getPropertyValue(KEYBOARD_VAR),
  }
}
const CLOSED = { open: null, covers: '' }

beforeEach(() => {
  // A finger: the browser the tests run in has a mouse.
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true,
  } as MediaQueryList)
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  field = document.createElement('input')
  document.body.append(field)
  stop = watchKeyboard()
})

afterEach(() => {
  stop()
  field.parentElement?.closest(`[${KEYBOARD_FRAME_ATTR}]`)?.remove()
  field.remove()
  // Back to the browser's own.
  for (const name of ['height', 'offsetTop'])
    Reflect.deleteProperty(visual, name)
  Object.defineProperty(window, 'innerHeight', {
    value: FULL,
    configurable: true,
  })
  vi.restoreAllMocks()
})

describe('watchKeyboard', () => {
  it('iPhone: says how much the keyboard covers, and takes it back', async () => {
    expect(await reported()).toEqual(CLOSED)
    field.focus()
    expect(await reported()).toEqual(CLOSED)
    show(FULL - 336)
    expect(await reported()).toEqual({ open: '', covers: '336px' })
    field.blur()
    show(FULL)
    expect(await reported()).toEqual(CLOSED)
  })

  it('says when the keyboard leaves room for the field alone', async () => {
    field.focus()
    show(180)
    expect(await reported()).toEqual({
      open: 'tight',
      covers: `${FULL - 180}px`,
    })
  })

  it('Android: the window is shorter, so it is open and covers nothing', async () => {
    field.focus()
    await reported()
    shrink(FULL - 336)
    expect(await reported()).toEqual({ open: '', covers: '' })
    // Closed with Back: the field keeps the focus, the window its height.
    shrink(FULL)
    expect(await reported()).toEqual(CLOSED)
  })

  it('slides a frame one screen tall back when Safari has moved it', async () => {
    const frame = document.createElement('div')
    frame.setAttribute(KEYBOARD_FRAME_ATTR, '')
    document.body.append(frame)
    frame.append(field)
    field.focus()
    show(FULL - 336, 100)
    await reported()
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    })
  })

  it('leaves a page that is no such frame where it is', async () => {
    field.focus()
    show(FULL - 336, 100)
    expect(await reported()).toEqual({ open: '', covers: '236px' })
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('stopped, it leaves nothing behind and looks no more', async () => {
    field.focus()
    show(FULL - 336)
    await reported()
    stop()
    expect(await reported()).toEqual(CLOSED)
    show(FULL - 300)
    expect(await reported()).toEqual(CLOSED)
  })
})
