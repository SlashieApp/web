import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import messages from '@/app/(marketing)/i11n.json'

import { ReviewScreen } from './ReviewScreen'
import { expectFitsTheCrop, withDemoPhone } from './screenStoryDecorator'

const copy = messages.en.landing.phone
const f = copy.review.flow

/** Story-only: the finished job's page with the review on it, once it shows. */
function reviewed(canvasElement: HTMLElement): HTMLElement | null {
  return canvasElement.querySelector<HTMLElement>('[data-reviewed]')
}

/**
 * Story-only: gives five stars, unless the screen's autoplay beat (about
 * 2.6 s after it starts) already did, then waits for the comment to be typed
 * and the finished job's page to open.
 */
async function leaveReview(canvasElement: HTMLElement) {
  if (!reviewed(canvasElement)) {
    const stars = within(canvasElement).queryByRole('button', { name: f.rate })
    const given = canvasElement
      .querySelector('[data-stars]')
      ?.getAttribute('data-stars')
    if (stars && given === '0') {
      await userEvent.click(stars)
      // A mouse tap leaves no focus ring; the synthetic click would.
      stars.blur()
    }
  }
  await waitFor(() => expect(reviewed(canvasElement)).not.toBeNull(), {
    timeout: 9000,
  })
}

const meta = {
  title: 'Marketing/Landing/ReviewScreen',
  component: ReviewScreen,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { copy: { control: false } },
  args: { copy, active: true, intro: true },
  // The landing's phone: the pinned one, or the cropped one with `compact`.
  decorators: [withDemoPhone],
} satisfies Meta<typeof ReviewScreen>

export default meta
type Story = StoryObj<typeof meta>

/** Resting (not active): no stars given, Post review grey. */
export const Resting: Story = {
  args: { active: false },
}

/**
 * Playing: the app's one-screen Leave a review: "How did Alex do?", five empty
 * stars pulsing across the width, and Post review waiting in grey. No steps.
 */
export const Playing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const text of [f.header, f.question, f.hint, f.submit]) {
      await expect(canvas.getByText(text)).toBeInTheDocument()
    }
    await expect(
      canvas.getByRole('button', { name: f.rate }),
    ).toBeInTheDocument()
    await expect(canvas.queryByText(f.commentLabel)).toBeNull()
    await expect(canvas.queryByText(/^Step \d/)).toBeNull()
  },
}

/**
 * Reviewed: five stars, a few words typed under them, Post review is pressed,
 * and the screen lands on the finished job's page with "Your review" on it.
 */
export const Reviewed: Story = {
  play: async ({ canvasElement }) => {
    await leaveReview(canvasElement)
    const page = reviewed(canvasElement) as HTMLElement
    await expect(page).toHaveTextContent(f.completed)
    await expect(page).toHaveTextContent(f.completedHeadline)
    await expect(page).toHaveTextContent(f.yours)
    await expect(page).toHaveTextContent(f.text)
  },
}

/**
 * Cropped phone (the inline steps below `lg`), playing: the question, the
 * stars, their line and the button above the crop.
 */
export const Compact: Story = {
  args: { compact: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: ({ canvasElement }) =>
    expectFitsTheCrop(canvasElement, [f.question, f.hint, f.submit]),
}

/** Cropped phone, five stars given: the comment fits above the button too. */
export const CompactRated: Story = {
  args: { compact: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const stars = within(canvasElement).queryByRole('button', { name: f.rate })
    if (stars) await userEvent.click(stars)
    await expectFitsTheCrop(canvasElement, [
      f.question,
      f.rated,
      f.commentLabel,
      f.submit,
    ])
  },
}

/** Cropped phone, reviewed: Completed, "Job complete" and "Your review" are whole above the crop. */
export const CompactReviewed: Story = {
  args: { compact: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await leaveReview(canvasElement)
    await expectFitsTheCrop(canvasElement, [f.completedHeadline, f.yours])
  },
}
