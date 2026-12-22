import {
  Currency,
  TaskBudgetUnit,
  TaskDateTimeType,
  TaskPaymentMethod,
} from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'

import { storyImage } from '@/app/(stepflow)/stepflowStoryHelpers'

import { quoteStoryTask, withQuoteStory } from '../../taskQuoteStoryFixtures'
import { TaskQuoteSummaryCard } from './TaskQuoteSummaryCard'

const meta: Meta<typeof TaskQuoteSummaryCard> = {
  title: 'Quote flow/TaskQuoteSummaryCard',
  component: TaskQuoteSummaryCard,
  parameters: {
    layout: 'padded',
  },
}

export default meta
type Story = StoryObj<typeof meta>

const card = (task: Parameters<typeof quoteStoryTask>[0] = {}) => [
  withQuoteStory({ task: quoteStoryTask(task) }, { maxWidth: '520px' }),
]

/** Photo (tap to view), the day and time it is wanted, the town, and the budget. */
export const Default: Story = {
  decorators: card(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText(/10 Jun.* · 14:00 · Westminster/),
    ).toBeVisible()
    await expect(canvas.getByText('£120 · Fixed price')).toBeVisible()
  },
}

/** Tapping the photo opens all the task's photos full screen, from the first. */
export const PhotoPreviewOpen: Story = {
  decorators: card({
    images: [storyImage('#9ec5e8', 144), storyImage('#f0c987', 144)],
  }),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'Mount bookshelf on living room wall photo 1',
      }),
    )
    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
      { name: 'Photo preview' },
    )
    await within(dialog).findByText('1 of 2')
  },
}

/** No photo on the task: the words take the whole tile. */
export const NoPhoto: Story = { decorators: card({ images: [] }) }

/** No location on the task: the line is the day and time alone. */
export const NoLocation: Story = { decorators: card({ location: undefined }) }

/** Flexible timing: no day, so it reads "Flexible". */
export const FlexibleTiming: Story = {
  decorators: card({
    datetime: { type: TaskDateTimeType.Flexible, date: null, time: null },
  }),
}

/** Paid by the hour: "£25 · Per hour". */
export const PerHourBudget: Story = {
  decorators: card({
    budget: {
      amount: 25,
      currency: Currency.Gbp,
      unit: TaskBudgetUnit.PerHour,
    },
    paymentMethods: [TaskPaymentMethod.Cash],
  }),
}

/** No budget on the task: "Open budget". */
export const NoBudget: Story = { decorators: card({ budget: null }) }

/** A long title is clamped to two lines. */
export const LongTitle: Story = {
  decorators: card({
    title:
      'Mount a large bookshelf and two floating shelves on the living room wall, then tidy up and remove all the packaging afterwards',
  }),
}
