import {
  Currency,
  OrderPartyRole,
  OrderStatus,
  QuoteStatus,
  TaskBookingStatus,
  TaskStatus,
} from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { AppToastHost } from '@/utils/appToast'

import {
  TASK_DETAIL_PIN_CLEARANCE,
  TASK_DETAIL_PIN_HEIGHT_VAR,
} from '../../helpers/taskDetailPinClearance'
import { withTaskDetailStory } from '../../helpers/taskDetailStoryDecorator'
import { withOrderReviewSeed } from '../../helpers/taskDetailStoryExtras'
import {
  STORY_TASK_ID,
  type TaskDetailStoryConfig,
  storyInvoiceOrder,
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from '../../helpers/taskDetailStoryFixtures'
import { TaskDetailMainCta } from './TaskDetailMainCta'

/**
 * The view's primary action. On web it sits top right above the cards; on
 * phones it pins to the bottom of the screen over a soft wash.
 */
const meta = {
  title: 'Task detail/Layout/TaskDetailMainCta',
  component: TaskDetailMainCta,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof TaskDetailMainCta>

export default meta
type Story = StoryObj<typeof meta>

const desktop = { globals: { viewport: { value: 'desktop' } } } as const
const phone = {
  globals: { viewport: { value: 'mobile1' } },
  parameters: { layout: 'fullscreen' },
} as const

const FUTURE_START = '2030-06-10T09:00:00.000Z'
const FUTURE_END = '2030-06-10T11:00:00.000Z'

const competitorQuote = storyTaskQuote({
  id: 'quote-detail-2',
  workerUserId: 'worker-detail-2',
  price: { amount: 95, currency: Currency.Gbp },
  worker: {
    id: 'worker-detail-2',
    profile: { name: 'Sam Taylor', avatarUrl: null },
    worker: { id: 'worker-profile-2', isVerified: false, title: null },
  } as never,
})

/** An open task before its first quote. */
const noQuotesYet = storyTaskDetail({ quotes: [] })

const bookedTask = storyTaskDetail({
  status: TaskStatus.Awarded,
  bookingStatus: TaskBookingStatus.Booked,
  quotes: [storyTaskQuote({ status: QuoteStatus.Accepted })],
})

const completedOrder = storyTaskOrder({
  status: OrderStatus.Completed,
  closedAt: '2026-06-10T17:00:00.000Z',
})

function cta(config: Partial<TaskDetailStoryConfig>) {
  return { decorators: [withTaskDetailStory(config)] }
}

/** The pin portals to the page body, outside the story canvas. */
const pin = (canvasElement: HTMLElement) =>
  within(canvasElement.ownerDocument.body)

// ----------------------------------------------------------------- web

/** Owner of an open task with no quotes yet: Preview the page as a visitor sees it. */
export const OwnerPreview: Story = {
  ...desktop,
  ...cta({ viewer: 'owner', task: noQuotesYet }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Preview' })
  },
}

/**
 * The same owner with Slashie Pro (FE-603): Find worker takes the button and
 * opens the list of workers who fit the task. Preview is in Help & actions.
 */
export const OwnerFindWorker: Story = {
  ...desktop,
  ...cta({ viewer: 'owner', pro: true, task: noQuotesYet }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('link', { name: 'Find worker' }),
    ).toHaveAttribute('href', `/tasks/${STORY_TASK_ID}/find-worker`)
    await expect(canvas.queryByRole('link', { name: 'Preview' })).toBeNull()
  },
}

/**
 * From the first quote until they book (FE-682, Ryan 22 Dec 2026): Compare
 * quotes. It is a button, not a link: the quotes are on this page.
 */
export const OwnerCompareQuotes: Story = {
  ...desktop,
  ...cta({ viewer: 'owner' }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Compare 2 quotes' })
    await expect(canvas.queryByRole('link', { name: 'Preview' })).toBeNull()
  },
}

/** Every owner gets it: with Slashie Pro it takes over from Find worker too. */
export const OwnerCompareQuotesWithPro: Story = {
  ...desktop,
  ...cta({ viewer: 'owner', pro: true }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Compare 2 quotes' })
    await expect(canvas.queryByRole('link', { name: 'Find worker' })).toBeNull()
  },
}

/** One quote is nothing to compare. */
export const OwnerViewOneQuote: Story = {
  ...desktop,
  ...cta({
    viewer: 'owner',
    task: storyTaskDetail({ quotes: [competitorQuote] }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: 'View 1 quote' })
  },
}

/** Suspended by Slashie: no quote can be accepted, so Preview stays. */
export const OwnerSuspendedWithQuotes: Story = {
  ...desktop,
  ...cta({
    viewer: 'owner',
    task: storyTaskDetail({
      suspension: { bySlashie: true, posterSuspended: false },
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Preview' })
    await expect(canvas.queryByRole('button', { name: /quotes/ })).toBeNull()
  },
}

/** Slashie Pro changes nothing for a worker looking at someone else's task. */
export const WorkerWithProStillSendsQuote: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    pro: true,
    task: storyTaskDetail({ quotes: [competitorQuote] }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Send quote' })
    await expect(canvas.queryByRole('link', { name: 'Find worker' })).toBeNull()
  },
}

/** Worker who has not quoted: the budget joined to Send quote. */
export const WorkerSendQuote: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: storyTaskDetail({ quotes: [competitorQuote] }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Send quote' })
  },
}

/** Worker whose quote is waiting: their asking price joined to Edit quote. */
export const WorkerEditQuote: Story = {
  ...desktop,
  ...cta({ viewer: 'worker' }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Edit quote' })
  },
}

/** Signed in without a worker profile: what they could earn, Become a worker. */
export const CustomerBecomeWorker: Story = {
  ...desktop,
  ...cta({ viewer: 'nonWorker' }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Become a worker' })
  },
}

/** Signed out: Log in to quote. */
export const GuestSignIn: Story = {
  ...desktop,
  ...cta({ viewer: 'visitor' }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Log in to quote' })
  },
}

/** Before the booked time: the other person's name and contact, Message. */
export const BookedMessage: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: bookedTask,
    order: storyTaskOrder({ bookedStart: FUTURE_START, bookedEnd: null }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Message' })
  },
}

/** Forty minutes before the booked start, on the day (FE-718). */
const setOffOrder = storyTaskOrder({
  bookedStart: new Date(Date.now() + 40 * 60_000).toISOString(),
  bookedEnd: null,
  canMarkOnTheWay: true,
})

/**
 * On the day (FE-718): "I’m on my way" asks how far away the worker is. A
 * choice sends at once: the dialog closes, a toast says the customer knows,
 * and Message takes the button's place.
 */
export const WorkerOnMyWay: Story = {
  ...desktop,
  decorators: [
    (Story) => (
      <>
        <Story />
        <AppToastHost />
      </>
    ),
    withTaskDetailStory({
      viewer: 'worker',
      task: bookedTask,
      order: setOffOrder,
      responses: {
        MarkOrderOnTheWay: {
          kind: 'data',
          data: {
            markOrderOnTheWay: {
              __typename: 'Order',
              id: setOffOrder.id,
              status: setOffOrder.status,
              canMarkOnTheWay: false,
              onTheWay: {
                __typename: 'OrderOnTheWay',
                at: new Date().toISOString(),
                minutes: 20,
                dueAt: new Date(Date.now() + 20 * 60_000).toISOString(),
              },
            },
          },
        },
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    const body = pin(canvasElement)
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'I’m on my way',
      }),
    )
    const dialog = within(
      await body.findByRole('dialog', { name: 'How far away are you?' }),
    )
    await userEvent.click(
      dialog.getByRole('button', { name: 'About 20 minutes' }),
    )
    await body.findByText('Alex Chen knows you’re on the way')
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await within(canvasElement).findByRole('link', { name: 'Message' })
  },
}

/** Refused by the API: the dialog says why, once, and stays open. */
export const WorkerOnMyWayRefused: Story = {
  ...desktop,
  decorators: [
    (Story) => (
      <>
        <Story />
        <AppToastHost />
      </>
    ),
    withTaskDetailStory({
      viewer: 'worker',
      task: bookedTask,
      order: setOffOrder,
      responses: {
        MarkOrderOnTheWay: {
          kind: 'graphqlError',
          code: 'ON_THE_WAY_TOO_LATE',
        },
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    const body = pin(canvasElement)
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'I’m on my way',
      }),
    )
    const dialog = within(
      await body.findByRole('dialog', { name: 'How far away are you?' }),
    )
    await userEvent.click(
      dialog.getByRole('button', { name: 'Longer, or not sure' }),
    )
    const reason = 'It’s too late to say this for this booking.'
    await expect(await dialog.findByRole('alert')).toHaveTextContent(reason)
    await expect(body.getAllByText(reason)).toHaveLength(1)
    await expect(
      dialog.getByRole('button', { name: 'About 10 minutes' }),
    ).toBeEnabled()
  },
}

/**
 * Booked time has started (FE-641): the agreed price with Send invoice, which
 * opens the invoice filled in from the booking.
 */
export const WorkerSendInvoice: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: bookedTask,
    order: storyInvoiceOrder('worker', 'none'),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Agreed price')
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Send invoice' }),
    )
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'Send invoice',
    })
  },
}

/** Invoice sent: its total with Mark as paid, which asks first. */
export const WorkerMarkPaid: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: bookedTask,
    order: storyInvoiceOrder('worker', 'sent'),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Invoice sent')
    await canvas.findByText('£110')
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Mark as paid' }),
    )
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'Mark this invoice as paid?',
    })
  },
}

/** The customer disputed it: Send corrected invoice. */
export const WorkerInvoiceDisputed: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: bookedTask,
    order: storyInvoiceOrder('worker', 'disputed'),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Invoice disputed')
    await canvas.findByRole('button', { name: 'Send corrected invoice' })
  },
}

/** The customer with an invoice to pay: Message. They pay the worker directly. */
export const OwnerInvoiceToPay: Story = {
  ...desktop,
  ...cta({
    viewer: 'owner',
    task: bookedTask,
    order: storyInvoiceOrder('owner', 'sent'),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Message' })
    await expect(canvas.queryByRole('button', { name: /pay/i })).toBeNull()
  },
}

/** Job finished and not reviewed yet: Review. */
export const CompletedReview: Story = {
  ...desktop,
  ...cta({ viewer: 'owner', task: bookedTask, order: completedOrder }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Review' })
  },
}

/** Job finished and reviewed: the button becomes Get receipt. */
export const CompletedGetReceipt: Story = {
  ...desktop,
  decorators: [
    withOrderReviewSeed({
      orderId: 'order-detail-1',
      viewerHasSubmittedReview: true,
      viewerReview: {
        id: 'review-1',
        stars: 5,
        comment: 'Tidy and on time.',
        createdAt: '2026-06-11T10:00:00.000Z',
      },
    }),
    withTaskDetailStory({
      viewer: 'owner',
      task: bookedTask,
      order: completedOrder,
    }),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole(
      'button',
      { name: 'Get receipt' },
      { timeout: 4000 },
    )
  },
}

/** The API says the owner can reopen a cancelled task (`Task.canReopen`). */
const cancelledTask = storyTaskDetail({
  status: TaskStatus.Cancelled,
  canReopen: true,
})

/**
 * Owner of a cancelled task (BE-108): Reopen task, which asks first. Not now
 * closes the dialog; Repost stays under Help & actions.
 */
export const OwnerReopen: Story = {
  ...desktop,
  ...cta({ viewer: 'owner', task: cancelledTask }),
  play: async ({ canvasElement }) => {
    const body = pin(canvasElement)
    await userEvent.click(
      await within(canvasElement).findByRole('button', { name: 'Reopen task' }),
    )
    const dialog = within(
      await body.findByRole('dialog', { name: 'Reopen this task?' }),
    )
    await dialog.findByText(
      'It will be open for quotes again, and workers with pending quotes will be told.',
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Not now' }))
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
  },
}

/**
 * Reopen task confirmed: "Task reopened", and the task is open again. Its
 * quotes were closed when it was cancelled, so the main button is Preview.
 */
export const OwnerReopened: Story = {
  ...desktop,
  decorators: [
    (Story) => (
      <>
        <Story />
        <AppToastHost />
      </>
    ),
    withTaskDetailStory({
      viewer: 'owner',
      task: {
        ...cancelledTask,
        quotes: [storyTaskQuote({ status: QuoteStatus.Closed })],
      },
      responses: {
        ReopenTask: {
          kind: 'data',
          data: {
            reopenTask: {
              __typename: 'Task',
              id: cancelledTask.id,
              status: TaskStatus.Open,
            },
          },
        },
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    const body = pin(canvasElement)
    await userEvent.click(
      await within(canvasElement).findByRole('button', { name: 'Reopen task' }),
    )
    const dialog = within(
      await body.findByRole('dialog', { name: 'Reopen this task?' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Reopen task' }))
    await body.findByText('Task reopened')
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await within(canvasElement).findByRole('link', { name: 'Preview' })
  },
}

/** Reopen refused by the API: its error copy as a toast; the dialog stays. */
export const OwnerReopenRefused: Story = {
  ...desktop,
  decorators: [
    (Story) => (
      <>
        <Story />
        <AppToastHost />
      </>
    ),
    withTaskDetailStory({
      viewer: 'owner',
      task: cancelledTask,
      responses: {
        ReopenTask: { kind: 'graphqlError', code: 'TASK_NOT_REOPENABLE' },
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    const body = pin(canvasElement)
    await userEvent.click(
      await within(canvasElement).findByRole('button', { name: 'Reopen task' }),
    )
    const dialog = within(
      await body.findByRole('dialog', { name: 'Reopen this task?' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Reopen task' }))
    await body.findByText('This task can’t be reopened.')
    await waitFor(() => expect(body.getByRole('dialog')).toBeVisible())
  },
}

/**
 * A booked task whose booking was cancelled (BE-113): the task stays AWARDED
 * and the API says it can be reopened, so the main button is Reopen task,
 * not Repost. The dialog says the task takes quotes again; it doesn't say a
 * booking will be cancelled, since it already was.
 */
export const OwnerReopenAfterCancelledBooking: Story = {
  ...desktop,
  decorators: [
    (Story) => (
      <>
        <Story />
        <AppToastHost />
      </>
    ),
    withTaskDetailStory({
      viewer: 'owner',
      task: storyTaskDetail({
        status: TaskStatus.Awarded,
        bookingStatus: TaskBookingStatus.None,
        canReopen: true,
        quotes: [
          storyTaskQuote({ status: QuoteStatus.Accepted }),
          competitorQuote,
        ],
      }),
      order: storyTaskOrder({
        status: OrderStatus.Cancelled,
        closedAt: '2026-06-10T17:00:00.000Z',
      }),
      responses: {
        ReopenTask: {
          kind: 'data',
          data: {
            reopenTask: {
              __typename: 'Task',
              id: bookedTask.id,
              status: TaskStatus.Open,
            },
          },
        },
      },
    }),
  ],
  play: async ({ canvasElement }) => {
    const body = pin(canvasElement)
    const reopen = await within(canvasElement).findByRole('button', {
      name: 'Reopen task',
    })
    await expect(
      within(canvasElement).queryByRole('link', { name: 'Repost this task' }),
    ).toBeNull()
    await userEvent.click(reopen)
    const dialog = within(
      await body.findByRole('dialog', { name: 'Reopen this task?' }),
    )
    await dialog.findByText(
      'It will be open for quotes again, and workers with pending quotes will be told.',
    )
    await expect(dialog.queryByText(/will be cancelled/)).toBeNull()
    await userEvent.click(dialog.getByRole('button', { name: 'Reopen task' }))
    // The dialog closes only once reopened, and the task is open again, with
    // the other worker's quote still live.
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await within(canvasElement).findByRole('button', { name: /quote/ })
  },
}

/**
 * A booking that was cancelled on a suspended task: the API doesn't offer a
 * reopen (`canReopen` false), so Repost stays the main button.
 */
export const OwnerBookingCancelledRepost: Story = {
  ...desktop,
  ...cta({
    viewer: 'owner',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.None,
      canReopen: false,
      suspension: { bySlashie: true, posterSuspended: false },
      quotes: [storyTaskQuote({ status: QuoteStatus.Accepted })],
    }),
    order: storyTaskOrder({
      status: OrderStatus.Cancelled,
      closedAt: '2026-06-10T17:00:00.000Z',
    }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Repost this task' })
    await expect(
      within(canvasElement).queryByRole('button', { name: 'Reopen task' }),
    ).toBeNull()
  },
}

/** A cancelled task Slashie suspended can't be reopened: no main button. */
export const OwnerCancelledSuspended: Story = {
  ...desktop,
  ...cta({
    viewer: 'owner',
    task: storyTaskDetail({
      status: TaskStatus.Cancelled,
      suspension: { bySlashie: true, posterSuspended: false },
    }),
  }),
  play: async ({ canvasElement }) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(
      within(canvasElement).queryByRole('button', { name: 'Reopen task' }),
    ).toBeNull()
  },
}

/**
 * The customer is suspended (BE-108), job time started: the booking is
 * frozen, so the worker gets no Send invoice.
 */
export const WorkerFrozenNoSendInvoice: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: bookedTask,
    order: storyInvoiceOrder('worker', 'none', {
      counterpartySuspension: {
        role: OrderPartyRole.Customer,
        name: 'Alex Chen',
        canReopen: false,
      },
    }),
  }),
  play: async ({ canvasElement }) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(
      within(canvasElement).queryByRole('button', { name: 'Send invoice' }),
    ).toBeNull()
  },
}

/** Worker whose booking was cancelled: Browse other tasks. */
export const WorkerBrowseTasks: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: bookedTask,
    order: storyTaskOrder({
      status: OrderStatus.Cancelled,
      closedAt: '2026-06-10T17:00:00.000Z',
    }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', {
      name: 'Browse other tasks',
    })
  },
}

/**
 * Worker whose quote stayed pending while someone else is booked (BE-113):
 * Browse other tasks, and nothing to edit.
 */
export const WorkerBookedByOtherBrowse: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.Booked,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', {
      name: 'Browse other tasks',
    })
    await expect(
      within(canvasElement).queryByRole('link', { name: 'Edit quote' }),
    ).toBeNull()
  },
}

/**
 * Worker whose quote stayed pending after the booking ended and the owner
 * hasn't reopened the task (BE-116): Browse other tasks, and nothing to edit.
 */
export const WorkerOtherBookingEndedBrowse: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.None,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', {
      name: 'Browse other tasks',
    })
    await expect(
      within(canvasElement).queryByRole('link', { name: 'Edit quote' }),
    ).toBeNull()
  },
}

/** Anyone not on an awarded booking: there is no main button. */
export const NoMainButton: Story = {
  ...desktop,
  ...cta({ viewer: 'visitor', task: bookedTask }),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(canvasElement).queryByRole('link')).toBeNull(),
    )
  },
}

// --------------------------------------------------------------- phone

/** Phone, owner: Preview pinned to the bottom. */
export const PhoneOwnerPreview: Story = {
  ...phone,
  ...cta({ viewer: 'owner', task: noQuotesYet }),
  play: async ({ canvasElement }) => {
    await pin(canvasElement).findByRole('link', { name: 'Preview' })
  },
}

/**
 * Phone, owner with quotes: Compare quotes pinned to the bottom, full width.
 * It steps aside while the quotes are in front (see the whole page's
 * `PhoneOwnerOpenWithQuotes`).
 */
export const PhoneOwnerCompareQuotes: Story = {
  ...phone,
  ...cta({ viewer: 'owner' }),
  play: async ({ canvasElement }) => {
    await expect(
      await pin(canvasElement).findByRole('button', {
        name: 'Compare 2 quotes',
      }),
    ).toBeVisible()
  },
}

/** Phone, worker: the budget and Send quote, full width. */
export const PhoneWorkerSendQuote: Story = {
  ...phone,
  ...cta({
    viewer: 'worker',
    task: storyTaskDetail({ quotes: [competitorQuote] }),
  }),
  play: async ({ canvasElement }) => {
    await pin(canvasElement).findByRole('link', { name: 'Send quote' })
  },
}

/** Phone, booked: the other person's contact and Message. */
export const PhoneBookedMessage: Story = {
  ...phone,
  ...cta({
    viewer: 'owner',
    task: bookedTask,
    order: storyTaskOrder({ bookedStart: FUTURE_START, bookedEnd: FUTURE_END }),
  }),
  play: async ({ canvasElement }) => {
    await pin(canvasElement).findByRole('link', { name: 'Message' })
  },
}

/** Phones: the same card pinned at the bottom, with "I’m on my way". */
export const PhoneOnMyWay: Story = {
  ...phone,
  ...cta({ viewer: 'worker', task: bookedTask, order: setOffOrder }),
  play: async ({ canvasElement }) => {
    const page = pin(canvasElement)
    await waitFor(() =>
      expect(
        page
          .queryAllByRole('button', { name: 'I’m on my way' })
          .filter((el) => el.checkVisibility()).length,
      ).toBe(1),
    )
  },
}

/** Phone, time started: Send invoice pinned at the bottom. */
export const PhoneSendInvoice: Story = {
  ...phone,
  ...cta({
    viewer: 'worker',
    task: bookedTask,
    order: storyInvoiceOrder('worker', 'none'),
  }),
  play: async ({ canvasElement }) => {
    const page = pin(canvasElement)
    // The hidden web copy has the same text: wait for the visible one.
    await waitFor(() =>
      expect(
        page
          .queryAllByRole('button', { name: 'Send invoice' })
          .filter((el) => el.checkVisibility()).length,
      ).toBe(1),
    )
  },
}

// ------------------------------------------------ asked to quote (FE-507)

const asked = (dismissed: boolean, customerName = 'Alex Chen') =>
  storyTaskDetail({
    quotes: [competitorQuote],
    viewerQuoteInvitation: {
      customerName,
      createdAt: '2026-06-01T10:00:00.000Z',
      dismissed,
    },
  })

/** Worker asked to quote: a one-line note by Send quote. */
export const WorkerAskedToQuote: Story = {
  ...desktop,
  ...cta({ viewer: 'worker', task: asked(false) }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Send quote' })
    await expect(canvas.getByText('Alex Chen asked you to quote')).toBeVisible()
  },
}

/** Not for me: the note is gone and Send quote stays. */
export const WorkerDismissedInvitation: Story = {
  ...desktop,
  ...cta({ viewer: 'worker', task: asked(true) }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Send quote' })
    await expect(canvas.queryByText(/asked you to quote/)).toBeNull()
  },
}

/** Nobody asked: no note. */
export const WorkerNotAsked: Story = {
  ...desktop,
  ...cta({
    viewer: 'worker',
    task: storyTaskDetail({ quotes: [competitorQuote] }),
  }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Send quote' })
    await expect(
      within(canvasElement).queryByText(/asked you to quote/),
    ).toBeNull()
  },
}

/** Phone: the note is in the pinned bar with the button. */
export const PhoneWorkerAskedToQuote: Story = {
  ...phone,
  ...cta({ viewer: 'worker', task: asked(false) }),
  play: async ({ canvasElement }) => {
    const body = pin(canvasElement)
    await body.findByRole('link', { name: 'Send quote' })
    // The web copy of the control is hidden on phones; the pin's is the one shown.
    const notes = body.getAllByText('Alex Chen asked you to quote')
    const shown = notes.filter((element) => element.checkVisibility())
    await expect(shown).toHaveLength(1)
    const note = shown[0]
    await expect(note.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    )
  },
}

/** The space kept under the page for the pin, as the page's spacer resolves it. */
function clearancePx(): number {
  const probe = document.createElement('div')
  probe.style.height = TASK_DETAIL_PIN_CLEARANCE
  probe.style.width = '1px'
  document.body.append(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height
}

function pinHeightPx(): number {
  // The web copy of the control is hidden on phones (height 0).
  const heights = [...document.querySelectorAll('[data-task-detail-pin]')].map(
    (element) => element.getBoundingClientRect().height,
  )
  return Math.max(0, ...heights)
}

/**
 * A phone held sideways: the pinned card gives the page its height back. It is
 * 8 inside its edge and 4 off the foot of the screen, it has no note line (a
 * screen reader still says the note), its wash ends 16 above it, and the page
 * still clears it.
 */
export const SidewaysPinnedCard: Story = {
  ...viewportAt(844, 390),
  parameters: {
    ...viewportAt(844, 390).parameters,
    layout: 'fullscreen',
  },
  ...cta({
    viewer: 'worker',
    task: asked(false, 'Alexandria Montgomery-Featherstonehaugh'),
  }),
  play: async ({ canvasElement }) => {
    const shown = (
      await pin(canvasElement).findAllByRole('link', {
        name: 'Send quote',
      })
    ).filter((element) => element.checkVisibility())
    await expect(shown).toHaveLength(1)
    const card = shown[0].parentElement as HTMLElement
    await expect(getComputedStyle(card).padding).toBe('8px')
    const note = within(card).getByText(/asked you to quote/)
    await expect(note.getBoundingClientRect().height).toBe(1)
    await expect(window.innerHeight - card.getBoundingClientRect().bottom).toBe(
      4,
    )
    const wash = document.querySelector(
      '[data-task-detail-main-cta-fade]',
    ) as HTMLElement
    await expect(wash.getBoundingClientRect().height).toBe(pinHeightPx() + 16)
    await waitFor(() =>
      expect(clearancePx()).toBeGreaterThanOrEqual(pinHeightPx()),
    )
  },
}

/** Phone: the note makes the pin taller; the page's clearance still covers it. */
export const PhoneAskedClearanceCoversPin: Story = {
  ...phone,
  ...cta({
    viewer: 'worker',
    task: asked(false, 'Alexandria Montgomery-Featherstonehaugh'),
  }),
  play: async ({ canvasElement }) => {
    const body = pin(canvasElement)
    await body.findByRole('link', { name: 'Send quote' })
    await waitFor(() =>
      expect(clearancePx()).toBeGreaterThanOrEqual(pinHeightPx()),
    )
    // The measured height is what lifts the clearance over the fixed 7.5rem.
    await expect(
      document.documentElement.style.getPropertyValue(
        TASK_DETAIL_PIN_HEIGHT_VAR,
      ),
    ).toBe(`${pinHeightPx()}px`)
  },
}
