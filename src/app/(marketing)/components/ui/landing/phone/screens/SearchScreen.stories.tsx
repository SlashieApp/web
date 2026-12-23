import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'

import messages from '@/app/(marketing)/i11n.json'
import { formatMessage } from '@/i18n/loadPageI11n'

import { SearchScreen } from './SearchScreen'
import { expectFitsTheCrop, withDemoPhone } from './screenStoryDecorator'

const copy = messages.en.landing.phone

/** The task whose pin is tapped. */
const tapped = copy.tasks.wardrobe

/**
 * Story-only: taps the second pin, unless the screen's autoplay beat (about
 * 2.6 s after it starts) already did, then waits for that task's card.
 */
async function tapSecondPin(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  if (!canvas.queryByText(tapped.title)) {
    const pin = await canvas.findByRole('button', {
      name: formatMessage(copy.search.selectPin, { price: tapped.price }),
    })
    await userEvent.click(pin)
    // A mouse tap leaves no focus ring; the synthetic click would.
    pin.blur()
  }
  await expect(await canvas.findByText(tapped.title)).toBeInTheDocument()
}

const meta = {
  title: 'Marketing/Landing/SearchScreen',
  component: SearchScreen,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { copy: { control: false } },
  args: { copy, active: true, intro: true },
  // The landing's phone: the pinned one, or the cropped one with `compact`.
  decorators: [withDemoPhone],
} satisfies Meta<typeof SearchScreen>

export default meta
type Story = StoryObj<typeof meta>

/** Resting (not active): the phone is off screen, so pins and card are hidden. */
export const Resting: Story = {
  args: { active: false },
}

/** Playing: pins and card enter, the second pin pulses, autoplay taps it. */
export const Playing: Story = {}

/** After the tap: the second pin is selected and its task's card shows (its kind, price, distance and date). */
export const PinTapped: Story = {
  play: ({ canvasElement }) => tapSecondPin(canvasElement),
}

/**
 * The card's tile wears the task's own icon (`DEMO_TASK_ICONS`, not one plant
 * for every task): the second task's tile differs
 * from the first's.
 */
export const CardIconFollowsTheTask: Story = {
  play: async ({ canvasElement }) => {
    const tile = () =>
      canvasElement.querySelector<SVGElement>('[data-search-card] svg')
    const first = tile()?.innerHTML
    await tapSecondPin(canvasElement)
    const second = tile()?.innerHTML
    await expect(first).toBeTruthy()
    await expect(second).toBeTruthy()
    await expect(second).not.toBe(first)
  },
}

/**
 * Cropped phone (the inline steps below `lg`): three pins over the map and the
 * selected task's card resting above the crop; the second pin pulses.
 */
export const Compact: Story = {
  args: { compact: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: ({ canvasElement }) => expectFitsTheCrop(canvasElement),
}

/** Cropped phone after the tap: the second task's card is whole above the crop. */
export const CompactPinTapped: Story = {
  args: { compact: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await tapSecondPin(canvasElement)
    await expectFitsTheCrop(canvasElement, [tapped.title, tapped.kind])
  },
}
