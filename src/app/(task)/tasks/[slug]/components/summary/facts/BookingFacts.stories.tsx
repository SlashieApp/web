import { Stack } from '@chakra-ui/react'
import {
  OrderStatus,
  QuoteStatus,
  TaskPaymentMethod,
  TaskStatus,
} from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { ComponentType } from 'react'
import { expect, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'
import { Card } from '@ui'

import { withTaskDetailStory } from '../../../helpers/taskDetailStoryDecorator'
import {
  type OrderReviewSeed,
  withOrderReviewSeed,
} from '../../../helpers/taskDetailStoryExtras'
import {
  STORY_WORKER_ID,
  type TaskDetailStoryConfig,
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from '../../../helpers/taskDetailStoryFixtures'
import {
  AgreedPriceFact,
  OtherPartyFact,
  RecordFact,
  ReviewsFact,
} from './BookingFacts'

/** The facts as a group of the Task summary stacks them, without its heading. */
function FactsCard({ facts }: { facts: ComponentType[] }) {
  return (
    <Card layout="section" framed maxW="560px">
      <Stack gap={2}>
        {facts.map((Fact) => (
          <Fact key={Fact.name} />
        ))}
      </Stack>
    </Card>
  )
}

/**
 * The booking facts in the Task summary: the other person, the agreed price,
 * the order record and the reviews. The Task summary stories show them in
 * context, each under its group's heading ("Your worker", "Agreed price",
 * "Timeline", "Reviews": FE-638); these cover the variations inside each
 * fact.
 */
const meta = {
  title: 'Task detail/Summary/BookingFacts',
  component: OtherPartyFact,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof OtherPartyFact>

export default meta
type Story = StoryObj<typeof meta>

const bookedTask = (workerPhone: string | null = null) =>
  storyTaskDetail({
    status: TaskStatus.Awarded,
    quotes: [
      storyTaskQuote({
        status: QuoteStatus.Accepted,
        worker: {
          id: STORY_WORKER_ID,
          profile: {
            name: 'Jordan Lee',
            avatarUrl: null,
            contactNumber: workerPhone,
          },
          worker: { id: 'worker-profile-1', isVerified: true, title: null },
        } as never,
      }),
    ],
  })

const completedOrder = storyTaskOrder({
  status: OrderStatus.Completed,
  closedAt: '2026-06-10T17:00:00.000Z',
})

function booking(
  Fact: ComponentType,
  config: Partial<TaskDetailStoryConfig>,
): Story {
  return {
    render: () => <FactsCard facts={[Fact]} />,
    decorators: [withTaskDetailStory(config, { maxWidth: '640px' })],
  }
}

// ------------------------------------------------------------ other party

/** Owner: the worker's name, avatar and phone number. */
export const OtherPartyWorkerWithPhone: Story = {
  ...booking(OtherPartyFact, {
    viewer: 'owner',
    task: bookedTask('+44 7700 900456'),
    order: storyTaskOrder(),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Jordan Lee')
    await canvas.findByText('+44 7700 900456')
    // "Your worker" is the group's heading in the summary, not the fact's.
    await expect(canvas.queryByText('Your worker')).toBeNull()
  },
}

/** Booked worker: the customer's name with phone and email. */
export const OtherPartyCustomer: Story = {
  ...booking(OtherPartyFact, {
    viewer: 'worker',
    task: bookedTask(),
    order: storyTaskOrder(),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Alex Chen')
    await canvas.findByText(/alex@example.com/)
  },
}

/** No contact details shared yet: the name alone. */
export const OtherPartyNameOnly: Story = {
  ...booking(OtherPartyFact, {
    viewer: 'owner',
    task: bookedTask(),
    order: storyTaskOrder(),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Jordan Lee')
  },
}

// ----------------------------------------------------------- agreed price

/** The agreed total, with how it is paid. */
export const AgreedPriceCash: Story = {
  ...booking(AgreedPriceFact, {
    viewer: 'owner',
    task: bookedTask(),
    order: storyTaskOrder(),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Agreed total')
    await canvas.findByText('Cash')
  },
}

/** Paid by bank transfer. */
export const AgreedPriceBankTransfer: Story = {
  ...booking(AgreedPriceFact, {
    viewer: 'owner',
    task: bookedTask(),
    order: storyTaskOrder({
      snapshot: {
        ...storyTaskOrder().snapshot,
        paymentMethods: [TaskPaymentMethod.BankTransfer],
      },
    }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Bank transfer')
  },
}

// ------------------------------------------------------------ order record

/** Booking under way: quote accepted, then Booked as the current step. */
export const RecordActive: Story = booking(RecordFact, {
  viewer: 'owner',
  task: bookedTask(),
  order: storyTaskOrder(),
})

/** Finished: quote accepted, booked and job completed, all done. */
export const RecordCompleted: Story = booking(RecordFact, {
  viewer: 'owner',
  task: bookedTask(),
  order: completedOrder,
})

/** Cancelled: the record ends on "Booking cancelled". */
export const RecordCancelled: Story = {
  ...booking(RecordFact, {
    viewer: 'owner',
    task: bookedTask(),
    order: storyTaskOrder({
      status: OrderStatus.Cancelled,
      closedAt: '2026-06-10T17:00:00.000Z',
    }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Booking cancelled')
  },
}

/** In Chinese: the steps and their dates, with no English in the row (FE-675). */
export const RecordCompletedChinese: Story = {
  ...RecordCompleted,
  parameters: {
    ...RecordCompleted.parameters,
    nextjs: { navigation: { pathname: '/zh-hk/task/task-detail-1' } },
  },
  render: () => (
    <LocaleProvider>
      <FactsCard facts={[RecordFact]} />
    </LocaleProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const last = await canvas.findByText('工作已完成')
    await canvas.findByText('報價已接受')
    await canvas.findByText('已預約')
    const record = last.closest('ol, ul, [data-fact]') ?? canvasElement
    await expect(record.textContent ?? '').not.toMatch(/[A-Za-z]{2,}/)
  },
}

/**
 * A booking still stored in the retired "conflict" status reads as a live
 * booking: Booked is the current step, with no "Needs resolving".
 */
export const RecordLegacyConflict: Story = {
  ...booking(RecordFact, {
    viewer: 'owner',
    task: bookedTask(),
    order: storyTaskOrder({ status: OrderStatus.Conflict }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Booked')
    await expect(canvas.queryByText('Needs resolving')).toBeNull()
  },
}

// ----------------------------------------------------------------- reviews

/** A review seeded onto the completed order, with the viewer as the owner. */
function reviews(seed: Omit<OrderReviewSeed, 'orderId'>): Story {
  return {
    render: () => <FactsCard facts={[ReviewsFact]} />,
    decorators: [
      withOrderReviewSeed({ orderId: 'order-detail-1', ...seed }),
      withTaskDetailStory(
        { viewer: 'owner', task: bookedTask(), order: completedOrder },
        { maxWidth: '640px' },
      ),
    ],
  }
}

/** Neither review exists yet: a prompt to review once the job is done. */
export const ReviewsNoneYet: Story = {
  ...reviews({ canSubmit: true }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText(/Review this completed job/)
  },
}

/** Your review, still inside the 48-hour edit window: Edit review. */
export const ReviewsYoursEditable: Story = {
  ...reviews({
    viewerHasSubmittedReview: true,
    viewerReview: {
      id: 'review-yours',
      stars: 5,
      comment: 'Tidy, on time and fair.',
      createdAt: new Date().toISOString(),
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Tidy, on time and fair.')
    await canvas.findByRole('link', { name: 'Edit review' })
  },
}

/** Your review after the edit window: locked, and waiting on theirs. */
export const ReviewsYoursLocked: Story = {
  ...reviews({
    viewerHasSubmittedReview: true,
    viewerReview: {
      id: 'review-yours',
      stars: 4,
      comment: 'Good work.',
      createdAt: '2026-06-11T10:00:00.000Z',
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Editing closed after 48 hours.')
    await canvas.findByText(/You’ll see their review/)
  },
}

/** Both reviews are in: yours, then theirs with a Report this review button. */
export const ReviewsBoth: Story = {
  ...reviews({
    viewerHasSubmittedReview: true,
    viewerReview: {
      id: 'review-yours',
      stars: 5,
      comment: 'Tidy, on time and fair.',
      createdAt: new Date().toISOString(),
    },
    counterpartReview: {
      id: 'review-theirs',
      stars: 5,
      comment: 'Clear brief and paid on the day.',
      createdAt: '2026-06-11T12:00:00.000Z',
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Their review')
    await canvas.findByText('Clear brief and paid on the day.')
  },
}
