import {
  OrderRequestKind,
  QuoteStatus,
  ThreadAttentionKind,
} from '@codegen/schema'
import type { ThreadFieldsFragment } from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { greenButtons } from '@/app/(task)/helpers/taskPageRules.testing'
import { TaskDetailProvider } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import {
  STORY_OWNER_ID,
  STORY_TASK_ID,
  STORY_WORKER_ID,
  storyTaskDetail,
  storyTaskQuote,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import type { TaskDetailRecord } from '@/app/(task)/tasks/[slug]/helpers/taskDetailUtils'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { AppToastHost } from '@/utils/appToast'

import { ThreadNeedsYou, useThreadNeed } from './ThreadBottomPin'
import { ThreadPin } from './ThreadPin'
import { messagesStory } from './messagesStoryDecorator'
import {
  FUTURE_END,
  FUTURE_START,
  type MessagesViewer,
  bookedTask,
  invoicedTask,
  needs,
  requestedOrder,
} from './messagesStoryFixtures'

/**
 * Story-only: what needs the viewer, as the thread's sheet shows it
 * (FE-543; it was the bottom pin above the composer).
 */
function NeedsYou({
  attention,
}: {
  attention: ThreadFieldsFragment['attention']
}) {
  const need = useThreadNeed(attention)
  return need ? <ThreadNeedsYou need={need} /> : null
}

/**
 * What needs the viewer, one story per ask (see `views/README.md`), inside
 * the task's detail context as the thread mounts it: the "Needs you" section
 * of the thread's sheet. Alex owns the task; Jordan is the booked worker.
 */
const meta = {
  title: 'Messages/ThreadNeedsYou',
  component: NeedsYou,
  parameters: { layout: 'fullscreen' },
  args: { attention: null },
  render: (args) => (
    <TaskDetailProvider taskId={STORY_TASK_ID} captureView={false}>
      <NeedsYou {...args} />
    </TaskDetailProvider>
  ),
} satisfies Meta<typeof NeedsYou>

export default meta
type Story = StoryObj<typeof meta>

/** A bottom pin story; `attention` is what the API says waits on the viewer. */
function ask(
  viewer: MessagesViewer,
  task: TaskDetailRecord,
  attention: ThreadFieldsFragment['attention'],
): Story {
  return { args: { attention }, decorators: messagesStory({ viewer, task }) }
}

/** Waits for the task to load and the pin to show the given view. */
const shows = async (canvasElement: HTMLElement, view: string) => {
  await waitFor(() =>
    expect(
      canvasElement.querySelector(`[data-thread-need="${view}"]`),
    ).toBeVisible(),
  )
  return within(canvasElement)
}

const rescheduleTask = bookedTask(
  requestedOrder(OrderRequestKind.Reschedule, STORY_WORKER_ID),
)

/** bottomPin.reschedule: Jordan wants to move the booking: Alex picks a time or keeps it. */
export const Reschedule: Story = {
  ...ask('owner', rescheduleTask, needs(ThreadAttentionKind.AnswerReschedule)),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.reschedule')
    await expect(
      canvas.getByRole('region', { name: 'Needs you' }),
    ).toBeVisible()
    await expect(
      canvas.getByText('Jordan Lee wants to move the booking'),
    ).toBeVisible()
    // Their times are a pick list, then one Use this time for the picked
    // one (FE-569): the first future time is picked to start with.
    const times = canvas.getByRole('radiogroup', { name: 'Times offered' })
    await expect(within(times).getAllByRole('radio')).toHaveLength(2)
    await expect(within(times).getAllByRole('radio')[0]).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(
      canvas.getAllByRole('button', { name: 'Use this time' }),
    ).toHaveLength(1)
    // No rejecting a reschedule (BE-125): propose other times instead.
    await expect(
      canvas.getByRole('button', { name: 'Propose other times' }),
    ).toBeVisible()
  },
}

/** bottomPin.cancel: Alex asked to cancel: Jordan accepts or keeps the booking. */
export const Cancel: Story = {
  ...ask(
    'worker',
    bookedTask(requestedOrder(OrderRequestKind.Cancel, STORY_OWNER_ID)),
    needs(ThreadAttentionKind.AnswerCancel),
  ),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.cancel')
    await expect(canvas.getByText('Alex Chen asked to cancel')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Accept cancellation' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Keep booking' }),
    ).toBeVisible()
  },
}

/** bottomPin.sendInvoice: the booked start has passed: Jordan sends their invoice. */
export const SendInvoice: Story = {
  ...ask(
    'worker',
    invoicedTask('worker', 'none'),
    needs(ThreadAttentionKind.SendInvoice),
  ),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.sendInvoice')
    await expect(canvas.getAllByText('Job time has started')).toHaveLength(1)
    await expect(
      canvas.getByText(
        'When the work is done, send your invoice. Mark it paid once you have been paid.',
      ),
    ).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Send invoice' }))
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'Send invoice',
    })
  },
}

/** bottomPin.markPaid: the invoice is sent: Jordan marks it paid, or changes it. */
export const MarkPaid: Story = {
  ...ask(
    'worker',
    invoicedTask('worker', 'sent'),
    needs(ThreadAttentionKind.MarkInvoicePaid),
  ),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.markPaid')
    await expect(canvas.getByText('Invoice sent')).toBeVisible()
    await expect(
      canvas.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['Mark as paid', 'Change invoice'])
    // Nothing else on screen marks it paid, so here it is green (FE-684).
    await expect(greenButtons(canvasElement)).toEqual(['Mark as paid'])
  },
}

/** bottomPin.invoiceDisputed: Alex disputed it: a corrected invoice comes first. */
export const InvoiceDisputed: Story = {
  ...ask(
    'worker',
    invoicedTask('worker', 'disputed'),
    needs(ThreadAttentionKind.InvoiceDisputed),
  ),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.invoiceDisputed')
    await expect(
      canvas.getByText('Alex Chen disputed your invoice'),
    ).toBeVisible()
    await expect(
      canvas.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['Send corrected invoice', 'Mark as paid'])
    await expect(greenButtons(canvasElement)).toEqual([
      'Send corrected invoice',
    ])
  },
}

/**
 * bottomPin.payInvoice: Jordan sent an invoice: Alex pays them directly.
 * Slashie takes no payment, so there is no Pay button: the one action is
 * Dispute invoice.
 */
export const PayInvoice: Story = {
  ...ask(
    'owner',
    invoicedTask('owner', 'sent'),
    needs(ThreadAttentionKind.PayInvoice),
  ),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.payInvoice')
    await expect(
      canvas.getByText('Jordan Lee sent you an invoice'),
    ).toBeVisible()
    await expect(
      canvas.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['Dispute invoice'])
  },
}

/** With the top pin, so a story can wait for the task before checking there's no ask. */
const withTopPin: Story['render'] = (args) => (
  <TaskDetailProvider taskId={STORY_TASK_ID} captureView={false}>
    <ThreadPin attention={args.attention} />
    <NeedsYou {...args} />
  </TaskDetailProvider>
)

/** Waits for the task (the top pin) and checks the bottom pin stayed hidden. */
const hidden = async (canvasElement: HTMLElement) => {
  await waitFor(() =>
    expect(canvasElement.querySelector('[data-thread-pin]')).toBeVisible(),
  )
  await expect(canvasElement.querySelector('[data-thread-need]')).toBeNull()
}

/** Booked and before the start: nothing needs Alex, so there is no bottom pin. */
export const NothingNeeded: Story = {
  ...ask(
    'owner',
    bookedTask({ bookedStart: FUTURE_START, bookedEnd: FUTURE_END }),
    null,
  ),
  render: withTopPin,
  play: async ({ canvasElement }) => hidden(canvasElement),
}

/** Quotes to compare: the quote cards in the timeline handle it, not this pin. */
export const CompareQuotes: Story = {
  ...ask(
    'owner',
    storyTaskDetail(),
    needs(ThreadAttentionKind.CompareQuotes, 2),
  ),
  render: withTopPin,
  play: async ({ canvasElement }) => hidden(canvasElement),
}

/** Jordan already sent the invoice while the API still says Send invoice: hidden. */
export const AlreadyAnswered: Story = {
  ...ask(
    'worker',
    invoicedTask('worker', 'sent'),
    needs(ThreadAttentionKind.SendInvoice),
  ),
  render: withTopPin,
  play: async ({ canvasElement }) => hidden(canvasElement),
}

/** An ask this build has retired (Mark Done): nothing shows. */
export const RetiredAsk: Story = {
  ...ask(
    'owner',
    invoicedTask('owner', 'none'),
    needs(ThreadAttentionKind.MarkDone),
  ),
  render: withTopPin,
  play: async ({ canvasElement }) => hidden(canvasElement),
}

/** zh-HK: the reschedule answer in Traditional Chinese. */
export const ZhHk: Story = {
  ...Reschedule,
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/messages' } } },
  decorators: [
    ...messagesStory({ viewer: 'owner', task: rescheduleTask }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.reschedule')
    await expect(canvas.getByText('Jordan Lee 想更改預約時間')).toBeVisible()
    await expect(canvas.getByRole('region', { name: '待你處理' })).toBeVisible()
  },
}

/** Phones: the answer buttons stay in the pin. */
export const Phone: Story = {
  ...Reschedule,
  globals: { viewport: { value: 'mobile1' } },
}

// ------------------------------------------------ asked to quote (FE-507)

const invited = (dismissed = false, customerName = 'Alex Chen') =>
  storyTaskDetail({
    // Jordan has not quoted: the worker's open, not-quoted view.
    quotes: [],
    viewerQuoteInvitation: {
      customerName,
      createdAt: '2026-06-01T10:00:00.000Z',
      dismissed,
    },
  })

/** bottomPin.quoteInvitation: Jordan was asked to quote: Send a quote, or Not for me. */
export const QuoteInvitation: Story = {
  ...ask('worker', invited(), needs(ThreadAttentionKind.QuoteInvitation)),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.quoteInvitation')
    await expect(
      canvas.getByRole('region', { name: 'Needs you' }),
    ).toBeVisible()
    await expect(canvas.getByText('Alex Chen asked you to quote')).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Send a quote' }),
    ).toHaveAttribute('href', `/tasks/${STORY_TASK_ID}/quote`)
    await expect(
      canvas.getByRole('button', { name: 'Not for me' }),
    ).toBeEnabled()
  },
}

/** A customer with no name: the pin says "Customer asked you to quote". */
export const QuoteInvitationBlankName: Story = {
  ...ask(
    'worker',
    invited(false, ' '),
    needs(ThreadAttentionKind.QuoteInvitation),
  ),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.quoteInvitation')
    await expect(canvas.getByText('Customer asked you to quote')).toBeVisible()
  },
}

const refetchThreads = fn()

/** Not for me: silent, so no toast; the API is asked once, the pin goes, and the inbox is read again. */
export const QuoteInvitationNotForMe: Story = {
  args: { attention: needs(ThreadAttentionKind.QuoteInvitation) },
  decorators: messagesStory({
    viewer: 'worker',
    task: invited(),
    inbox: { refetchThreads },
    responses: {
      DismissQuoteInvitation: {
        kind: 'data',
        data: {
          dismissQuoteInvitation: {
            __typename: 'DismissQuoteInvitationPayload',
            taskId: STORY_TASK_ID,
            dismissedAt: '2026-06-02T10:00:00.000Z',
          },
        },
      },
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.quoteInvitation')
    await userEvent.click(canvas.getByRole('button', { name: 'Not for me' }))
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-thread-need]')).toBeNull(),
    )
    await expect(refetchThreads).toHaveBeenCalled()
    await expect(
      within(canvasElement.ownerDocument.body).queryByRole('status'),
    ).toBeNull()
  },
}

/** The API refuses Not for me: the pin stays, with one generic error toast. */
export const QuoteInvitationNotForMeFails: Story = {
  args: { attention: needs(ThreadAttentionKind.QuoteInvitation) },
  decorators: [
    ...messagesStory({
      viewer: 'worker',
      task: invited(),
      responses: {
        DismissQuoteInvitation: {
          kind: 'graphqlError',
          code: 'QUOTE_INVITE_NOT_FOUND',
        },
      },
    }),
    (Story) => (
      <>
        <Story />
        <AppToastHost />
      </>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.quoteInvitation')
    await userEvent.click(canvas.getByRole('button', { name: 'Not for me' }))
    await within(canvasElement.ownerDocument.body).findByText(
      "That didn't work. Refresh and try again.",
    )
    await expect(
      canvasElement.querySelector('[data-thread-need]'),
    ).toBeVisible()
  },
}

/** Already said Not for me: no pin, even if the inbox still says the invitation waits. */
export const QuoteInvitationDismissed: Story = {
  ...ask('worker', invited(true), needs(ThreadAttentionKind.QuoteInvitation)),
  play: async ({ canvasElement }) => {
    await new Promise((resolve) => setTimeout(resolve, 600))
    await expect(canvasElement.querySelector('[data-thread-need]')).toBeNull()
  },
}

/** Quote already sent: the task detail view is not the open, not-quoted one, so no pin. */
export const QuoteInvitationAfterQuoting: Story = {
  ...ask(
    'worker',
    storyTaskDetail({
      viewerQuoteInvitation: {
        customerName: 'Alex Chen',
        createdAt: '2026-06-01T10:00:00.000Z',
        dismissed: false,
      },
      quotes: [
        storyTaskQuote({
          id: 'quote-mine',
          workerUserId: STORY_WORKER_ID,
          status: QuoteStatus.Pending,
        }),
      ],
    }),
    needs(ThreadAttentionKind.QuoteInvitation),
  ),
  play: async ({ canvasElement }) => {
    await new Promise((resolve) => setTimeout(resolve, 600))
    await expect(canvasElement.querySelector('[data-thread-need]')).toBeNull()
  },
}

/** Phone: both buttons are in the pin, inside the screen. */
export const QuoteInvitationPhone: Story = {
  ...QuoteInvitation,
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.quoteInvitation')
    const controls = [
      canvas.getByRole('link', { name: 'Send a quote' }),
      canvas.getByRole('button', { name: 'Not for me' }),
    ]
    for (const control of controls) {
      await expect(control.getBoundingClientRect().right).toBeLessThanOrEqual(
        window.innerWidth,
      )
    }
  },
}

/** zh-HK. */
export const QuoteInvitationZhHk: Story = {
  ...QuoteInvitation,
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/messages' } } },
  decorators: [
    ...messagesStory({
      viewer: 'worker',
      task: invited(),
    }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = await shows(canvasElement, 'bottomPin.quoteInvitation')
    await expect(canvas.getByText('Alex Chen 邀請你報價')).toBeVisible()
    await expect(canvas.getByRole('link', { name: '傳送報價' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: '不適合我' })).toBeVisible()
  },
}
