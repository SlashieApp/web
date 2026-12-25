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
const WIDE = window.innerWidth

let finger: boolean
let stop: () => void
let field: HTMLInputElement

const set = (target: object, name: string, value: number) =>
  Object.defineProperty(target, name, { value, configurable: true })

/** An iPhone's keyboard: `height` of the window is left, slid up by `top`. */
function show(height: number, top = 0) {
  set(visual, 'height', height)
  set(visual, 'offsetTop', top)
  visual.dispatchEvent(new Event('resize'))
}

/** Safari slides the page up by `top` to show the field. */
function slide(top: number) {
  set(visual, 'offsetTop', top)
  visual.dispatchEvent(new Event('scroll'))
}

/** An Android phone: its window is `height` tall, and as wide as the way it is held. */
function shrink(height: number, width = WIDE) {
  set(window, 'innerHeight', height)
  set(window, 'innerWidth', width)
  set(visual, 'height', height)
  window.dispatchEvent(new Event('resize'))
}

/** Puts the field in a frame one screen tall (Messages, a sheet). */
function putInFrame() {
  const frame = document.createElement('div')
  frame.setAttribute(KEYBOARD_FRAME_ATTR, '')
  document.body.append(frame)
  frame.append(field)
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
  finger = true
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    get matches() {
      return finger
    },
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
  set(window, 'innerHeight', FULL)
  set(window, 'innerWidth', WIDE)
  document.body.style.removeProperty('height')
  vi.restoreAllMocks()
})

describe('watchKeyboard', () => {
  it('iPhone: says how much the keyboard covers, and takes it back', async () => {
    expect(await reported()).toEqual(CLOSED)
    field.focus()
    expect(await reported()).toEqual(CLOSED)
    show(FULL - 336)
    expect(await reported()).toEqual({ open: '', covers: '336px' })
    slide(100)
    expect(await reported()).toEqual({ open: '', covers: '236px' })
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

  it('Android: is closed once the field is left, before the window grows', async () => {
    field.focus()
    await reported()
    shrink(FULL - 336)
    await reported()
    field.blur()
    expect(await reported()).toEqual(CLOSED)
  })

  it('with a mouse, a shorter window is only a shorter window', async () => {
    finger = false
    field.focus()
    await reported()
    shrink(FULL - 336)
    expect(await reported()).toEqual(CLOSED)
  })

  it('turned with a field in focus and no keyboard, it is closed', async () => {
    shrink(844, 390)
    field.focus()
    await reported()
    shrink(390, 844)
    expect(await reported()).toEqual(CLOSED)
  })

  it('turned with the keyboard open, it is open until the window grows', async () => {
    shrink(844, 390)
    field.focus()
    await reported()
    shrink(508, 390)
    expect(await reported()).toEqual({ open: '', covers: '' })
    shrink(180, 844)
    expect(await reported()).toEqual({ open: 'tight', covers: '' })
    shrink(390, 844)
    expect(await reported()).toEqual(CLOSED)
  })

  it('in a frame that got shorter, brings the field back into view', async () => {
    putInFrame()
    const bring = vi.spyOn(field, 'scrollIntoView')
    field.focus()
    await reported()
    expect(bring).not.toHaveBeenCalled()
    show(FULL - 336)
    await reported()
    await vi.waitFor(() =>
      expect(bring).toHaveBeenCalledWith({
        block: 'nearest',
        inline: 'nearest',
      }),
    )
  })

  it('brings what is wrong with the field into view with it', async () => {
    putInFrame()
    field.setAttribute('aria-describedby', 'its-helper its-error')
    const [helper, error] = ['its-helper', 'its-error'].map((id) => {
      const line = document.createElement('p')
      line.id = id
      field.parentElement?.append(line)
      return vi.spyOn(line, 'scrollIntoView')
    })
    document.getElementById('its-error')?.setAttribute('role', 'alert')
    field.focus()
    await reported()
    show(FULL - 336)
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith({ block: 'nearest' }),
    )
    expect(helper).not.toHaveBeenCalled()
  })

  it('slides a frame one screen tall back when Safari has moved it', async () => {
    putInFrame()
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

  it('leaves a page that can scroll where it is, a frame in it or not', async () => {
    document.body.style.height = `${FULL * 3}px`
    putInFrame()
    field.focus()
    show(FULL - 336, 100)
    await reported()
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
