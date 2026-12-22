import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import messages from '@/app/(marketing)/i11n.json'

import { WorkerQuoteScreen } from './WorkerQuoteScreen'
import { expectFitsTheCrop, withDemoPhone } from './screenStoryDecorator'

const copy = messages.en.landing.phone
const f = copy.worker.flow

/** Story-only: the task page with the quote sent, once it shows. */
function sent(canvasElement: HTMLElement): HTMLElement | null {
  return canvasElement.querySelector<HTMLElement>('[data-quote-sent]')
}

/**
 * Story-only: presses Send, unless the screen's autoplay beat (about 2.6 s
 * after it starts) already did, then waits for the task's page.
 */
async function sendQuote(canvasElement: HTMLElement) {
  if (!sent(canvasElement)) {
    const send = within(canvasElement).queryByRole('button', { name: f.submit })
    if (send) {
      await userEvent.click(send)
      // A mouse tap leaves no focus ring; the synthetic click would.
      send.blur()
    }
  }
  await waitFor(() => expect(sent(canvasElement)).not.toBeNull(), {
    timeout: 8000,
  })
}

const meta = {
  title: 'Marketing/Landing/WorkerQuoteScreen',
  component: WorkerQuoteScreen,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { copy: { control: false } },
  args: { copy, active: true, intro: true },
  // The landing's phone: the pinned one, or the cropped one with `compact`.
  decorators: [withDemoPhone],
} satisfies Meta<typeof WorkerQuoteScreen>

export default meta
type Story = StoryObj<typeof meta>

/** Resting (not active): the form, filled in. */
export const Resting: Story = {
  args: { active: false },
}

/**
 * Playing: the app's one-screen Send a quote: the task it is for, the price
 * and how it compares with the budget, the day and time, and the button that
 * says what it sends, pulsing. No steps.
 */
export const Playing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const text of [
      f.header,
      copy.tasks.wardrobe.title,
      f.priceTitle,
      f.price,
      f.matches,
      f.timesTitle,
      f.start,
    ]) {
      await expect(canvas.getByText(text)).toBeInTheDocument()
    }
    await expect(
      canvas.getByRole('button', { name: f.submit }),
    ).toBeInTheDocument()
    await expect(canvas.queryByText(/^Step \d/)).toBeNull()
  },
}

/**
 * Quote sent: one press, and the screen lands on the task's page: "Quote
 * sent", the quote and its time, with Edit quote pinned.
 */
export const QuoteSent: Story = {
  play: async ({ canvasElement }) => {
    await sendQuote(canvasElement)
    const page = sent(canvasElement) as HTMLElement
    await expect(page).toHaveTextContent(f.sentHeadline)
    await expect(page).toHaveTextContent(f.price)
    await expect(page).toHaveTextContent(f.slot)
    await expect(page).toHaveTextContent(f.editQuote)
  },
}

/**
 * Cropped phone (the inline steps below `lg`), playing: the task in the bar,
 * the price, the days and the button above the crop.
 */
export const Compact: Story = {
  args: { compact: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: ({ canvasElement }) =>
    expectFitsTheCrop(canvasElement, [
      f.priceTitle,
      f.price,
      f.matches,
      f.chosenDate,
      f.submit,
    ]),
}

/** Cropped phone, quote sent: "Quote sent", its line, the quote and its time are whole above the crop. */
export const CompactQuoteSent: Story = {
  args: { compact: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await sendQuote(canvasElement)
    await expectFitsTheCrop(canvasElement, [
      f.sentHeadline,
      f.yourQuote,
      f.proposedTimes,
    ])
  },
}
