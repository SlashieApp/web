import { expect, within } from 'storybook/test'

/** The WCAG relative luminance of an opaque computed colour (`rgb(r, g, b)`). */
function luminance(color: string): number {
  const channels = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/)?.slice(1)
  if (!channels) throw new Error(`Not an opaque colour: ${color}`)
  const [r, g, b] = channels.map((channel) => {
    const share = Number(channel) / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ]
  return (light + 0.05) / (dark + 0.05)
}

/** Where every part of a demo sits, without its tag. */
function layoutOf(demo: HTMLElement, tag: HTMLElement): string[] {
  return [demo, ...demo.querySelectorAll('*')]
    .filter((part) => !tag.contains(part))
    .map((part) => {
      const { left, top, width, height } = part.getBoundingClientRect()
      return [left, top, width, height].join(' ')
    })
}

/**
 * Story and test only: a landing demo is seen to be made up (FE-678). It wears
 * one tag saying `text`, across the top edge of the drawn `device` (its phone
 * or browser window) and centred on it. The tag is whole, with nothing cutting
 * or covering it, readable (12px at the least, at any size of the device, and
 * AA contrast), and the demo does not move to make room for it.
 *
 * It scrolls the tag into view: check anything that hangs on the scroll first.
 */
export async function expectExampleTag(
  demo: HTMLElement,
  device: Element,
  text: string,
) {
  const tag = within(demo).getByText(text)
  tag.scrollIntoView({ block: 'center', behavior: 'instant' })
  await expect(tag).toBeVisible()

  const style = getComputedStyle(tag)
  await expect(Number.parseFloat(style.fontSize)).toBeGreaterThanOrEqual(12)
  await expect(
    contrast(style.color, style.backgroundColor),
  ).toBeGreaterThanOrEqual(4.5)

  const box = tag.getBoundingClientRect()
  // Drawn at its own size: a scaled phone or scene does not shrink the words.
  await expect(Math.abs(box.height - tag.offsetHeight)).toBeLessThan(1)

  const edge = device.getBoundingClientRect()
  await expect(box.top).toBeLessThan(edge.top)
  await expect(box.bottom).toBeGreaterThan(edge.top)
  const middle = box.left + box.width / 2
  await expect(
    Math.abs(middle - (edge.left + edge.width / 2)),
  ).toBeLessThanOrEqual(1)

  // The tag is what is painted at its middle and just inside each side.
  const centre = box.top + box.height / 2
  for (const [x, y] of [
    [middle, centre],
    [box.left + 3, centre],
    [box.right - 3, centre],
    [middle, box.top + 2],
    [middle, box.bottom - 2],
  ] as const) {
    await expect(tag.ownerDocument.elementFromPoint(x, y)).toBe(tag)
  }

  const tagged = layoutOf(demo, tag)
  tag.style.display = 'none'
  const untagged = layoutOf(demo, tag)
  tag.style.removeProperty('display')
  await expect(tagged).toEqual(untagged)
}
