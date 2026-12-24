import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import messages from '@/app/(marketing)/i11n.json'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { expectExampleTag } from '../exampleTag.testing'
import { HeroStage } from './HeroStage'
import { buildHeroStageCopy } from './heroStageCopy'

const copy = buildHeroStageCopy(messages.en.landing.heroStage, 'en')
const zhCopy = buildHeroStageCopy(messages.zh_hk.landing.heroStage, 'zh-hk')

/** The design the scene's width shows: the other one takes no room. */
function shownHost(canvasElement: HTMLElement, design: 'wide' | 'compact') {
  const other = design === 'wide' ? 'compact' : 'wide'
  const shown = canvasElement.querySelector<HTMLElement>(`.sh-host--${design}`)
  const hidden = canvasElement.querySelector<HTMLElement>(`.sh-host--${other}`)
  if (!shown || !hidden) throw new Error('The scene has no hosts')
  return { shown, hidden }
}

/** The scene is tagged as an example on its window or phone, in `text`. */
async function expectTaggedScene(
  canvasElement: HTMLElement,
  design: 'wide' | 'compact',
  text: string,
) {
  const { shown } = shownHost(canvasElement, design)
  const device = shown.querySelector(
    design === 'wide' ? '.sh-window' : '.sh-phone',
  )
  if (!device) throw new Error('The scene has no device')
  await expectExampleTag(shown, device, text)
}

/**
 * What the picture may never show (FE-712): a main button that is not about
 * the quotes, or two green Accepts at once.
 */
async function expectOneWayForward(shown: HTMLElement, quote: string) {
  const page = shown.querySelector<HTMLElement>('.sh-scene[data-on]')
  const main = page?.querySelector('.sh-main')
  if (!page || !main) throw new Error('The scene has no main button')
  await expect(main).toHaveTextContent(quote)
  await expect(
    page.querySelectorAll('.sh-accept[data-variant="primary"]').length,
  ).toBeLessThanOrEqual(1)
}

const meta = {
  title: 'Marketing/Landing/HeroStage',
  component: HeroStage,
  parameters: { layout: 'fullscreen' },
  // Held between the page's gutters, as the hero holds it: the phone design
  // takes the gutter back.
  decorators: [
    (Story) => (
      <Box px="pageGutter">
        <Story />
      </Box>
    ),
  ],
  args: { copy },
} satisfies Meta<typeof HeroStage>

export default meta
type Story = StoryObj<typeof meta>

/**
 * A desktop column: the customer's task page in a browser window, laid out as
 * the web page is. Two quotes arrive at the top of the list, and the heading,
 * the pin and the green button count them. The customer presses Compare 3
 * quotes, accepts the Best match and confirms its time, and the page returns
 * to the top, booked. A second task then gets its second quote before the loop
 * starts again. One picture to a screen reader, tagged as an example on the
 * window's top edge.
 */
export const Desktop: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('img', { name: copy.label })).toBeVisible()

    const { shown, hidden } = shownHost(canvasElement, 'wide')
    await expect(getComputedStyle(hidden).display).toBe('none')
    await expect(shown.getBoundingClientRect().height).toBeGreaterThan(300)
    await expect(
      within(shown).getAllByText(copy.tasks[0]?.title ?? '').length,
    ).toBeGreaterThan(0)

    // The kit's styles sit above Chakra's reset layer (`stage/layers.css`):
    // the window's bar keeps its padding, the quote's button its own.
    const bar = shown.querySelector('.ss-window__bar')
    if (!bar) throw new Error('The window has no bar')
    await expect(getComputedStyle(bar).paddingLeft).not.toBe('0px')
    const accept = shown.querySelector('.ss-button')
    if (!accept) throw new Error('The scene has no Accept button')
    await expect(getComputedStyle(accept).paddingLeft).not.toBe('0px')
    // Not a control: nothing in the picture takes keyboard focus.
    await expect(shown.querySelector('button, a, input, [tabindex]')).toBeNull()

    await expectOneWayForward(shown, 'quote')
    await expectTaggedScene(canvasElement, 'wide', copy.exampleTag)
    // The tag stays off the window's address field.
    const address = shown.querySelector('.ss-window__url')
    if (!address) throw new Error('The window has no address')
    await expect(
      within(shown).getByText(copy.exampleTag).getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(address.getBoundingClientRect().top)
  },
}

/**
 * A phone column: the same task page as the app draws it, on a phone that
 * runs off the foot. Each quote is announced by a notification and opens as a
 * card, the green button is pinned to the foot of the screen until the quotes
 * are in view, and a tap accepts the best match in a dialog.
 */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { shown, hidden } = shownHost(canvasElement, 'compact')
    await expect(getComputedStyle(hidden).display).toBe('none')
    const phone = shown.querySelector('.ss-phone')
    if (!phone) throw new Error('The scene has no phone')
    const box = phone.getBoundingClientRect()
    // The phone fits the column, a gutter in from each side.
    await expect(box.left).toBeGreaterThanOrEqual(0)
    await expect(box.right).toBeLessThanOrEqual(
      canvasElement.getBoundingClientRect().right,
    )
    await expectOneWayForward(shown, 'quote')
    await expectTaggedScene(canvasElement, 'compact', copy.exampleTag)
  },
}

/** A tablet held upright: still the phone, its host as wide as the window. */
export const TabletColumn: Story = {
  ...viewportAt(768),
  play: async ({ canvasElement }) => {
    const { shown, hidden } = shownHost(canvasElement, 'compact')
    await expect(getComputedStyle(hidden).display).toBe('none')
    const box = shown.getBoundingClientRect()
    await expect(Math.round(box.left)).toBe(0)
    await expect(Math.round(box.width)).toBe(
      canvasElement.ownerDocument.documentElement.clientWidth,
    )
  },
}

/** A 1024 window: the scene has the width for the wide design. */
export const SmallDesktop: Story = {
  ...viewportAt(1024),
  play: async ({ canvasElement }) => {
    const { hidden } = shownHost(canvasElement, 'wide')
    await expect(getComputedStyle(hidden).display).toBe('none')
  },
}

/** Traditional Chinese copy (zh_hk bag): the same story, CJK labels. */
export const TraditionalChinese: Story = {
  args: { copy: zhCopy },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectOneWayForward(shownHost(canvasElement, 'wide').shown, '報價')
    await expectTaggedScene(canvasElement, 'wide', zhCopy.exampleTag)
  },
}

/** Traditional Chinese on a phone column. */
export const TraditionalChinesePhone: Story = {
  args: { copy: zhCopy },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectOneWayForward(shownHost(canvasElement, 'compact').shown, '報價')
    await expectTaggedScene(canvasElement, 'compact', zhCopy.exampleTag)
  },
}
