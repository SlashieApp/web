import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { type Root, createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  clearPlaces,
  markBack,
  readPlace,
  savePlace,
  usePlaceMemory,
} from './usePlaceMemory'

// A pane that scrolls, with a page in it that loads, fails or shows its rows.

type Shows = 'loading' | 'failure' | 'rows'

const PLACE = 300
const here = window.location.pathname + window.location.search

let pane: HTMLElement
let root: Root

function Page({ shows }: { shows: Shows }) {
  const ref = usePlaceMemory({
    ready: shows !== 'loading',
    failed: shows === 'failure',
  })
  const height = shows === 'failure' ? '80px' : '2000px'
  return createElement(
    'div',
    { ref, style: { height } },
    shows === 'failure' &&
      createElement(
        'p',
        { role: 'alert' },
        createElement('button', { type: 'button' }, 'Try again'),
      ),
  )
}

const show = (shows: Shows) =>
  flushSync(() => root.render(createElement(Page, { shows })))

const frames = (count: number) =>
  new Promise<void>((done) => {
    const next = (left: number) =>
      left ? requestAnimationFrame(() => next(left - 1)) : done()
    next(count)
  })

const press = (target: Element | null = pane.querySelector('button')) =>
  target?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))

const key = (name: string) =>
  pane.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))

const wheel = () =>
  pane.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, bubbles: true }))

beforeEach(async () => {
  pane = document.body.appendChild(document.createElement('div'))
  pane.style.cssText = 'height: 400px; overflow-y: auto'
  root = createRoot(pane)
  savePlace(here, PLACE)
  markBack(window.location.href)
})

afterEach(() => {
  root.unmount()
  pane.remove()
  clearPlaces()
})

describe('going back to a page', () => {
  it('waits for its rows, then goes to the place', async () => {
    show('loading')
    await frames(3)
    expect(pane.scrollTop).toBe(0)
    show('rows')
    await vi.waitFor(() => expect(pane.scrollTop).toBe(PLACE))
  })

  it('keeps the place while it failed, through Try again', async () => {
    show('loading')
    show('failure')
    await frames(3)
    // Off to another app and back, then Shift+Tab to the button.
    for (const name of ['Alt', 'Meta', 'Shift', 'Tab']) key(name)
    press()
    expect(readPlace(here)).toBe(PLACE)
    show('loading')
    await frames(3)
    show('rows')
    await vi.waitFor(() => expect(pane.scrollTop).toBe(PLACE))
  })

  it.each([
    ['Try again', 'button', PLACE],
    ['a link', 'a', 0],
  ])(
    'after %s on a card that was there before the page: %s, at %i',
    async (_name, what, top) => {
      const card = document.body.appendChild(document.createElement('div'))
      card.role = 'alert'
      card.innerHTML = '<button type="button">Try again</button><a>Browse</a>'
      const pressed = card.querySelector<HTMLElement>(what)
      press(pressed)
      pressed?.click()
      card.remove()
      show('loading')
      show('rows')
      await frames(5)
      expect(pane.scrollTop).toBe(top)
    },
  )

  it('forgets the place when they search for something else instead', async () => {
    show('loading')
    show('failure')
    await frames(3)
    key('t')
    show('loading')
    show('rows')
    await frames(5)
    expect(pane.scrollTop).toBe(0)
    expect(readPlace(here)).toBe(0)
  })

  it('stays where they scroll to while the rows load', async () => {
    show('loading')
    await frames(3)
    wheel()
    pane.scrollTop = 120
    show('rows')
    await frames(5)
    expect(pane.scrollTop).toBe(120)
    expect(readPlace(here)).toBe(120)
  })
})
