import { OrderStatus } from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import {
  expectGateCard,
  stepFlowCardRulesAt,
} from '@/app/(stepflow)/stepFlowPageRules.testing'
import {
  storyTaskOrder,
  storyTaskQuote,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { TaskReviewScreen } from './TaskReviewScreen'
import {
  REVIEW_STORY_COMMENT,
  REVIEW_ZH_HK,
  rate,
  rateAndPost,
  storyViewerReview,
  withReviewStory,
  withReviewZhHk,
} from './taskReviewStoryFixtures'

/**
 * Leave a review: five stars, a comment for those who want one, and one button
 * (Ryan 22 Dec 2026). Which situation shows is decided in `views/`.
 */
const meta: Meta<typeof TaskReviewScreen> = {
  title: 'Review flow/TaskReviewScreen',
  component: TaskReviewScreen,
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta
type Story = StoryObj<typeof meta>

/** The customer on a finished job, with no review yet. */
const newReview = [withReviewStory()]

const WAIT = { timeout: 3000 }

/** A refusal: its title, no stars, and one way back. */
async function expectCard(canvasElement: HTMLElement, title: string) {
  const canvas = within(canvasElement)
  await expect(
    await canvas.findByRole('heading', { name: title }, WAIT),
  ).toBeVisible()
  await expect(canvas.queryByRole('radio')).toBeNull()
  const back = canvas.getAllByRole('link', { name: 'Back to task' })
  await expect(back).toHaveLength(1)
  await expect(back[0]).toHaveAttribute('href', '/tasks/task-detail-story-1')
}

/** Asks about the worker by name; the button is grey until a star is picked. */
export const NewReview: Story = {
  decorators: newReview,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'How did Jordan do?' }),
    ).toBeVisible()
    await expect(
      canvas.getByText('Mount bookshelf on living room wall'),
    ).toBeVisible()
    await expect(
      canvas.getByText('One tap, then an optional comment.'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Post review' }),
    ).toBeVisible()
    // The comment is not there to skip past: it comes with the first star.
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/** The worker reviews the customer: the question suits working with someone. */
export const AsWorker: Story = {
  decorators: [withReviewStory({ viewer: 'worker' })],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('heading', {
        name: 'How was working with Alex?',
      }),
    ).toBeVisible()
  },
}

/** The other account was deleted: the question is about the job. */
export const NoName: Story = {
  decorators: [
    withReviewStory({
      task: {
        quotes: [
          storyTaskQuote({
            worker: {
              id: 'worker-detail-1',
              profile: { name: 'Deleted user', avatarUrl: null },
              worker: null,
            },
          } as Parameters<typeof storyTaskQuote>[0]),
        ],
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('heading', {
        name: 'How did the job go?',
      }),
    ).toBeVisible()
  },
}

/** Pressed with no star: it says what is missing and goes there. */
export const StarsRequired: Story = {
  decorators: newReview,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Post review' }),
    )
    await expect(
      await canvas.findByText('Pick your stars first.'),
    ).toBeVisible()
    await expect(
      canvasElement.ownerDocument.activeElement?.closest('[role="radiogroup"]'),
    ).not.toBeNull()
  },
}

/** A star picked: its word, the comment, and who will see the review. */
export const Rated: Story = {
  decorators: newReview,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await rate(canvasElement, 4)
    await expect(
      canvas.getByText('Good. Add a comment, or post it now.'),
    ).toBeVisible()
    await waitFor(() =>
      expect(canvas.getByText('Who sees your review')).toBeVisible(),
    )
  },
}

/** Stars and a comment. */
export const Filled: Story = {
  decorators: newReview,
  play: async ({ canvasElement }) => {
    await userEvent.type(await rate(canvasElement, 5), REVIEW_STORY_COMMENT)
    await expect(
      within(canvasElement).getByText(`${REVIEW_STORY_COMMENT.length}/500`),
    ).toBeVisible()
  },
}

/** Posting: the button waits, and can't be pressed twice. */
export const Posting: Story = {
  decorators: newReview,
  play: async ({ canvasElement }) => {
    await rateAndPost(canvasElement)
    // A loading Chakra button hides its label and sets data-loading.
    await waitFor(
      () =>
        expect(
          canvasElement.querySelector('button[data-loading]'),
        ).not.toBeNull(),
      WAIT,
    )
  },
}

/** The network failed: it says so above the button, and nothing is lost. */
export const PostFailed: Story = {
  decorators: [
    withReviewStory({ responses: { CreateReview: { kind: 'networkError' } } }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await rateAndPost(canvasElement)
    const alert = await canvas.findByText(
      'We couldn’t send your review. Your stars and comment are kept. Try again.',
      undefined,
      WAIT,
    )
    const button = canvas.getByRole('button', { name: 'Post review' })
    await waitFor(() =>
      expect(alert.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        button.getBoundingClientRect().top,
      ),
    )
    await expect(canvas.getByRole('textbox')).toHaveValue(REVIEW_STORY_COMMENT)
    await expect(
      canvas.getByRole('radio', { name: '5 out of 5 stars' }),
    ).toBeChecked()
  },
}

/** The API's own refusals are said in our words, never as a code. */
export const TooManyToday: Story = {
  decorators: [
    withReviewStory({
      responses: {
        CreateReview: { kind: 'graphqlError', code: 'REVIEW_RATE_LIMITED' },
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    await rateAndPost(canvasElement, '')
    const alert = await within(canvasElement).findByText(
      'You’ve left a lot of reviews today. Try again tomorrow.',
      undefined,
      WAIT,
    )
    // It slides open.
    await waitFor(() => expect(alert).toBeVisible())
  },
}

/** Close with a star picked asks first; "Keep editing" keeps it. */
export const CloseAsks: Story = {
  decorators: newReview,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await rate(canvasElement, 5)
    await userEvent.click(canvas.getByRole('link', { name: 'Close review' }))
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole(
      'dialog',
      { name: 'Discard your review?' },
      { timeout: 5000 },
    )
    await expect(dialog).toHaveAccessibleDescription(
      'Your stars and comment won’t be saved.',
    )
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Keep editing' }),
    )
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(
      canvas.getByRole('radio', { name: '5 out of 5 stars' }),
    ).toBeChecked()
  },
}

/** Within 48 hours of posting: it opens as they left it, with "Save changes". */
export const EditingReview: Story = {
  decorators: [
    withReviewStory({
      orderReview: { canSubmit: false, viewerReview: storyViewerReview(1) },
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Save changes' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('radio', { name: '4 out of 5 stars' }),
    ).toBeChecked()
    await expect(canvas.getByRole('textbox')).toHaveValue(REVIEW_STORY_COMMENT)
    await expect(canvas.getByText('Edit your review')).toBeInTheDocument()
  },
}

/** A saved comment over the limit: Save says so and goes to it. */
export const EditingTooLongComment: Story = {
  decorators: [
    withReviewStory({
      orderReview: {
        canSubmit: false,
        viewerReview: storyViewerReview(1, {
          comment: 'Tidy work. '.repeat(50),
        }),
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Save changes' }),
    )
    await expect(
      await canvas.findByText('Comment must be 500 characters or fewer.'),
    ).toBeVisible()
    await expect(canvas.getByRole('textbox')).toHaveFocus()
  },
}

/** Older than 48 hours: what they wrote, read only. */
export const ReviewLocked: Story = {
  decorators: [
    withReviewStory({
      orderReview: { canSubmit: false, viewerReview: storyViewerReview(72) },
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectCard(canvasElement, 'Your review')
    await expect(
      canvas.getByText('You can no longer edit this review.'),
    ).toBeVisible()
    await expect(canvas.getByText(REVIEW_STORY_COMMENT)).toBeVisible()
    await expect(
      canvas.getByRole('img', { name: /your rating.*4/i }),
    ).toBeVisible()
  },
}

/** The invoice is not paid yet: when reviews open, and a way back. */
export const NotFinished: Story = {
  decorators: [withReviewStory({ orderStatus: OrderStatus.Active })],
  play: async ({ canvasElement }) => {
    await expectCard(canvasElement, 'This job isn’t finished yet')
    await expect(
      within(canvasElement).getByText(
        'You can review it once the invoice is marked as paid, or disputed.',
      ),
    ).toBeVisible()
  },
}

/** The booking was cancelled: there is nothing to review. */
export const Cancelled: Story = {
  decorators: [withReviewStory({ orderStatus: OrderStatus.Cancelled })],
  play: ({ canvasElement }) =>
    expectCard(canvasElement, 'This booking was cancelled'),
}

/** Signed in, but not the customer or the worker on this job. */
export const NotPartOfJob: Story = {
  decorators: [withReviewStory({ viewer: 'nonWorker', orderStatus: null })],
  play: ({ canvasElement }) =>
    expectCard(canvasElement, 'You can’t review this job'),
}

/**
 * The task is suspended (BE-108): the API refuses reviews, so the page says
 * why instead of the form, with Back to task.
 */
export const TaskSuspended: Story = {
  decorators: [withReviewStory({ suspended: 'task' })],
  play: ({ canvasElement }) =>
    expectCard(
      canvasElement,
      'This task is suspended, so it can’t be changed.',
    ),
}

/** The other person's account is suspended (BE-108): the same, with its reason. */
export const CounterpartySuspended: Story = {
  decorators: [withReviewStory({ suspended: 'counterparty' })],
  play: ({ canvasElement }) =>
    expectCard(
      canvasElement,
      'The other person’s account is suspended, so this can’t be done right now.',
    ),
}

/** The API would refuse a review for a reason the page does not know. */
export const CannotReview: Story = {
  decorators: [withReviewStory({ orderReview: { canSubmit: false } })],
  play: ({ canvasElement }) =>
    expectCard(canvasElement, 'You can’t review this job right now'),
}

/** The review could not be loaded: Try again is the button. */
export const ReviewLoadFailed: Story = {
  decorators: [
    withReviewStory({ orderReview: { canSubmit: false, failed: true } }),
  ],
  play: async ({ canvasElement }) => {
    await expectCard(canvasElement, 'Couldn’t load your review')
    await expect(
      within(canvasElement).getByRole('button', { name: 'Try again' }),
    ).toBeVisible()
  },
}

/** The task itself could not be loaded: the same card. */
export const TaskLoadFailed: Story = {
  decorators: [withReviewStory({ taskFailed: true })],
  play: ({ canvasElement }) =>
    expectCard(canvasElement, 'Couldn’t load your review'),
}

const askForTheTask = fn()

/**
 * The server drew the task, and the connection dropped before their booking
 * came (FE-746): the same card, where the page used to load for ever. Try again
 * asks for the task.
 */
export const BookingLoadFailed: Story = {
  decorators: [withReviewStory({ viewerFailed: true, refetch: askForTheTask })],
  play: async ({ canvasElement }) => {
    askForTheTask.mockClear()
    await expectCard(canvasElement, 'Couldn’t load your review')
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Try again' }),
    )
    await expect(askForTheTask).toHaveBeenCalledTimes(1)
  },
}

/** Signed out: log in, then come back to this review. */
export const SignedOut: Story = {
  args: { orderIdFromLink: 'order-1' },
  decorators: [withReviewStory({ viewer: 'visitor' })],
  play: async ({ canvasElement }) => {
    await expectCard(canvasElement, 'Log in to review this job')
    await expect(
      within(canvasElement).getByRole('link', { name: 'Log in' }),
    ).toHaveAttribute(
      'href',
      '/login?next=%2Ftasks%2Ftask-detail-story-1%2Freview%3ForderId%3Dorder-1',
    )
  },
}

/**
 * A task that was reopened has a finished booking behind it, and no current
 * one: the link names the booking to review.
 */
export const EarlierBooking: Story = {
  args: { orderIdFromLink: 'order-earlier' },
  decorators: [
    withReviewStory({
      orderStatus: null,
      task: {
        orders: [
          storyTaskOrder({
            id: 'order-earlier',
            status: OrderStatus.Cancelled,
            reviewsOpenedAt: '2026-06-20T09:00:00.000Z',
          }),
        ],
      },
      responses: {
        OrderReviewState: {
          kind: 'data',
          data: {
            order: {
              __typename: 'Order',
              id: 'order-earlier',
              reviewState: {
                __typename: 'OrderReviewState',
                canSubmit: true,
                viewerHasSubmittedReview: false,
                viewerReview: null,
                counterpartReview: null,
              },
            },
          },
        },
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole(
        'heading',
        { name: 'How did Jordan do?' },
        WAIT,
      ),
    ).toBeVisible()
  },
}

/** Still loading: the shape of what is coming. */
export const Loading: Story = {
  decorators: [withReviewStory({ pending: true })],
}

/** Phones: the form fills the screen, and the button stays at its foot. */
export const Mobile: Story = {
  decorators: newReview,
  globals: { viewport: { value: 'mobile1' } },
}

/** Phones, with everything entered. */
export const MobileFilled: Story = {
  decorators: newReview,
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    await userEvent.type(await rate(canvasElement, 5), REVIEW_STORY_COMMENT)
  },
}

/** zh-HK. */
export const ZhHk: Story = {
  parameters: REVIEW_ZH_HK,
  decorators: [...newReview, withReviewZhHk],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'Jordan 做得如何？' }),
    ).toBeVisible()
    await userEvent.click(canvas.getAllByRole('radio')[4] as HTMLElement)
    await waitFor(() =>
      expect(canvas.getByText('誰會看到你的評價')).toBeVisible(),
    )
    await expect(canvas.getByRole('button', { name: '發佈評價' })).toBeVisible()
  },
}

/** The failure is in the reader's language too, not the API's. */
export const ZhHkPostFailed: Story = {
  parameters: REVIEW_ZH_HK,
  decorators: [
    withReviewStory({ responses: { CreateReview: { kind: 'networkError' } } }),
    withReviewZhHk,
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      (await canvas.findAllByRole('radio', undefined, WAIT))[4] as HTMLElement,
    )
    await userEvent.click(canvas.getByRole('button', { name: '發佈評價' }))
    const alert = await canvas.findByText(
      '未能傳送你的評價。你的星級和留言仍在，請再試一次。',
      undefined,
      WAIT,
    )
    // It slides open.
    await waitFor(() => expect(alert).toBeVisible())
  },
}

/**
 * Page layout (R2, R3): the flow header on the logo line; below lg a 720 column
 * left-aligned on it, and from lg one centred card with no rail beside it.
 */
export const Rules390: Story = {
  decorators: newReview,
  ...stepFlowCardRulesAt(390, 'Post review'),
}

export const Rules820: Story = {
  decorators: newReview,
  ...stepFlowCardRulesAt(820, 'Post review'),
}

export const Rules1024: Story = {
  decorators: newReview,
  ...stepFlowCardRulesAt(1024, 'Post review'),
}

export const Rules1366: Story = {
  decorators: newReview,
  ...stepFlowCardRulesAt(1366, 'Post review'),
}

export const Rules1920: Story = {
  decorators: newReview,
  ...stepFlowCardRulesAt(1920, 'Post review'),
}

/** Page layout (R6): a refusal is the centred status card, one width. */
export const GateRules390: Story = {
  ...NotFinished,
  ...viewportAt(390),
  play: async ({ canvasElement }) => {
    await expectCard(canvasElement, 'This job isn’t finished yet')
    expectGateCard(canvasElement, 390)
  },
}

export const GateRules1366: Story = {
  ...NotFinished,
  ...viewportAt(1366),
  play: async ({ canvasElement }) => {
    await expectCard(canvasElement, 'This job isn’t finished yet')
    expectGateCard(canvasElement, 1366)
  },
}
