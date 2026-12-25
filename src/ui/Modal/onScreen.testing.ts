import { expect } from 'storybook/test'

/** The element's middle is on the screen, with nothing drawn over it. */
export function expectOnScreen(element: HTMLElement) {
  const { left, top, width, height } = element.getBoundingClientRect()
  const there = element.ownerDocument.elementFromPoint(
    left + width / 2,
    top + height / 2,
  )
  expect(element.contains(there)).toBe(true)
}
