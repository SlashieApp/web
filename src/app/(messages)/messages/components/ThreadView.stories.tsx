import {
  type ApolloClient,
  ApolloLink,
  type InMemoryCache,
  type Reference,
} from '@apollo/client/core'
import { useApolloClient } from '@apollo/client/react'
import {
  FlashKind,
  type MessageThreadQuery,
  OrderPartyRole,
  OrderRequestKind,
  QuoteStatus,
  TaskBookingStatus,
  TaskStatus,
  ThreadAttentionKind,
  type ThreadFieldsFragment,
  type ThreadItemFieldsFragment,
} from '@codegen/schema'
import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { NEVER, from, of, throwError } from 'rxjs'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import MessageThread from '@/app/(messages)/messages/graphql/MessageThread.gql'
import { greenButtons } from '@/app/(task)/helpers/taskPageRules.testing'
import {
  STORY_WORKER_ID,
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { FINGER_MQ } from '@/theme/breakpoints'
import {
  boxOf,
  expectPx,
  viewportAt,
} from '@/ui/PageContainer/pageLines.testing'
import { AppToastHost } from '@/utils/appToast'
import { formatTimeSlotLabel } from '@/utils/timeSlots'

import { ThreadView } from './ThreadView'

import {
  messagesStory,
  sentMessageResponse,
  threadData,
} from './messagesStoryDecorator'
import {
  LONG_NAME,
  STORY_THREAD_ID,
  bookedConversation,
  bookedTask as bookedTaskWith,
  conversationFlash,
  conversationMessage,
  invoicedTask,
  jordanQuote,
  longNameWorker,
  longNamesThread,
  manyMessages,
  needs,
  requestedOrder,
  storyQuotes,
  systemAnnouncements,
  systemThread,
  taskThread,
} from './messagesStoryFixtures'

/** The owner's open task, so the header menu has its actions. */
const openTask = storyTaskDetail()

const FRAME = { height: '640px', maxW: '720px', task: openTask } as const

/** Jordan booked for a future slot: the top pin shows the time and price. */
const bookedTask = storyTaskDetail({
  status: TaskStatus.Awarded,
  bookingStatus: TaskBookingStatus.Booked,
  quotes: [storyTaskQuote({ status: QuoteStatus.Accepted })],
  orders: [
    storyTaskOrder({
      bookedStart: '2030-06-10T14:00:00.000Z',
      bookedEnd: '2030-06-10T16:00:00.000Z',
    }),
  ],
})

const BOOKED = { ...FRAME, task: bookedTask } as const

const meta = {
  title: 'Messages/ThreadView',
  component: ThreadView,
  parameters: { layout: 'fullscreen' },
  args: { threadId: STORY_THREAD_ID },
} satisfies Meta<typeof ThreadView>

export default meta
type Story = StoryObj<typeof meta>

const ownerItems = bookedConversation('owner')
const workerItems = bookedConversation('worker')

/** A quote still waiting for the owner. */
const pendingItems = [
  conversationFlash(
    'p-1',
    FlashKind.QuoteReceived,
    'New quote: £85',
    'Jordan can come on Saturday morning.',
    new Date().toISOString(),
    {
      quoteId: 'q-jordan',
      quote: jordanQuote({ status: QuoteStatus.Pending }),
    },
  ),
]

/**
 * thread.open: owner and worker chatting about a booked task. Day dividers,
 * the top pin under the header, and a one-line composer.
 */
export const Conversation: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    await expect(log).toHaveTextContent('the spare key is with the neighbour')
    await expect(within(log).getByText('Yesterday')).toBeVisible()
    await expect(within(log).getByText('Today')).toBeVisible()
    const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
    await expect(composer).toBeEnabled()
    // The one text field that is a box: rounded, one line 44 tall, level with
    // Send, and as rounded when it grows (FE-703).
    const send = canvas.getByRole('button', { name: 'Send' })
    const shape = () => composer.getBoundingClientRect()
    await expect(shape().height).toBe(44)
    await expect(shape().bottom).toBe(send.getBoundingClientRect().bottom)
    const style = getComputedStyle(composer)
    await expect(style.borderTopWidth).toBe('1px')
    await expect(style.borderRadius).toBe('22px')
    await userEvent.type(composer, 'One line{Shift>}{Enter}{/Shift}and another')
    await expect(shape().height).toBeGreaterThan(44)
    await expect(style.borderRadius).toBe('22px')
    await userEvent.clear(composer)
    await expect(canvas.getByRole('button', { name: 'Send' })).toBeDisabled()
  },
}

/** zh-HK: day dividers and the composer in Traditional Chinese. */
export const ZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/messages' } } },
  decorators: [
    ...messagesStory({
      viewer: 'owner',
      thread: taskThread('owner', {}, ownerItems),
      items: ownerItems,
      ...BOOKED,
    }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    await expect(within(log).getByText('今日')).toBeVisible()
    await expect(within(log).getByText('昨日')).toBeVisible()
    await expect(
      canvas.getByRole('textbox', { name: '傳送訊息給 Jordan Lee' }),
    ).toHaveAttribute('placeholder', '輸入訊息')
  },
}

/** The same conversation from the worker's side: the bubbles swap sides. */
export const AsWorker: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: taskThread('worker', {}, workerItems),
    items: workerItems,
    ...BOOKED,
  }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('textbox', {
        name: 'Message Alex Chen',
      }),
    ).toBeEnabled()
  },
}

/**
 * thread.locked: the poster before booking: "2 workers quoted", the live
 * quotes in the top pin, Accept on the quote card, no composer and no bottom
 * pin (the quote cards handle comparing).
 */
export const OwnerPendingQuote: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread(
      'owner',
      {
        canSend: false,
        otherParty: null,
        attention: needs(ThreadAttentionKind.CompareQuotes, 2),
      },
      pendingItems,
    ),
    items: pendingItems,
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: '2 workers quoted' }),
    ).toBeVisible()
    await expect(
      await canvas.findByText('Live quotes · cheapest £85'),
    ).toBeVisible()
    // A quote card opens the quote in the sheet, where Accept is (FE-543).
    const [card] = await canvas.findAllByRole('button', {
      name: /^Quote from Jordan Lee, £85/,
    })
    await expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
    await userEvent.click(card as HTMLElement)
    const sheet = await canvas.findByRole('dialog', {
      name: 'Quote from Jordan Lee',
    })
    await expect(
      within(sheet).getByRole('button', { name: 'Accept' }),
    ).toBeVisible()
    await expect(
      canvas.getByText('You can message here once a quote is accepted.'),
    ).toBeVisible()
  },
}

/** thread.locked: worker who has quoted and is waiting: their quote pinned and on the card, Awaiting reply. */
export const WorkerAwaitingReply: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: taskThread('worker', { canSend: false }, pendingItems),
    items: pendingItems,
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    await expect(within(log).getByText('Awaiting reply')).toBeVisible()
    await expect(await canvas.findByText('Your quote')).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

// ------------------------------------------- asked to quote (FE-608)

const noQuotesTask = storyTaskDetail({ quotes: [] })
const invitedByAlexTask = storyTaskDetail({
  quotes: [],
  viewerQuoteInvitation: {
    customerName: 'Alex Chen',
    createdAt: new Date().toISOString(),
    dismissed: false,
  },
})
const invitedWorker = {
  userId: STORY_WORKER_ID,
  name: 'Jordan Lee',
  avatarUrl: null,
  deleted: false,
  ratingSummary: { average: 4.8, count: 12 },
  hasPro: true,
}
const ownerAskedItems = [
  conversationFlash(
    'inv-owner',
    FlashKind.QuoteInvited,
    'Asked to quote',
    'You asked Jordan Lee to quote.',
    new Date().toISOString(),
    { isMine: true, invitedWorker },
  ),
]
const workerAskedItems = [
  conversationFlash(
    'inv-worker',
    FlashKind.QuoteInvited,
    'Asked to quote',
    'Alex Chen asked you to quote on this task.',
    new Date().toISOString(),
    { isMine: false, invitedWorker },
  ),
]

/**
 * The customer's thread after asking a worker to quote (Ryan 23 Nov,
 * FE-608): no bar pinned under the header (an open task with no quote has no
 * time or live status to show), and the worker's card under "Asked to quote".
 */
export const OwnerAskedToQuote: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread(
      'owner',
      { canSend: false, otherParty: null },
      ownerAskedItems,
    ),
    items: ownerAskedItems,
    ...FRAME,
    task: noQuotesTask,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    const card = await within(log).findByRole('link', {
      name: 'View Jordan Lee’s profile',
    })
    await expect(card).toBeVisible()
    await expect(within(card).getByText('4.8 (12)')).toBeVisible()
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-thread-pin-loading]'),
      ).toBeNull(),
    )
    await expect(canvasElement.querySelector('[data-thread-pin]')).toBeNull()
    await expect(canvas.queryByText('Your task is reaching workers')).toBeNull()
    await expect(
      canvas.getByText('You can message here once a quote is accepted.'),
    ).toBeVisible()
  },
}

/**
 * The invited worker's thread: no bar pinned either, the task's card under
 * "Asked to quote", and "Answer", which opens Send a quote and Not for me in
 * the sheet at the foot of the conversation.
 */
export const WorkerAskedToQuote: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: taskThread(
      'worker',
      {
        canSend: false,
        attention: needs(ThreadAttentionKind.QuoteInvitation),
      },
      workerAskedItems,
    ),
    items: workerAskedItems,
    ...FRAME,
    task: invitedByAlexTask,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const log = await canvas.findByRole('log')
    await waitFor(() =>
      expect(log.querySelector('[data-thread-task-card]')).not.toBeNull(),
    )
    await expect(canvasElement.querySelector('[data-thread-pin]')).toBeNull()
    await userEvent.click(
      await within(log).findByRole('button', { name: 'Answer' }),
    )
    // The sheet rises with the two answers.
    await expect(
      await body.findByRole('link', { name: 'Send a quote' }),
    ).toBeVisible()
    await expect(body.getByRole('button', { name: 'Not for me' })).toBeVisible()
  },
}

const askedTask = bookedTaskWith(
  requestedOrder(OrderRequestKind.Reschedule, STORY_WORKER_ID),
)
const askedItems = [
  conversationFlash(
    'a-1',
    FlashKind.RescheduleRequested,
    'New time proposed',
    'The worker proposed a new time for "Mount bookshelf on living room wall".',
    new Date().toISOString(),
  ),
  ...ownerItems,
]
const askedThread = taskThread(
  'owner',
  { attention: needs(ThreadAttentionKind.AnswerReschedule) },
  askedItems,
)

const refetchThreads = fn()

/** The booking after its start has passed (the fixture's default, in the past). */
const startedOrder = storyTaskOrder()

/**
 * The booked start passes while the thread is open: task detail's view moves
 * on (the cache says the booking is ahead, its next fetch says it has begun),
 * so the threads are fetched again, once, for `attention` to catch up. The
 * first view alone is not a change.
 */
export const BookedStartRefetchesThreads: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
    taskNext: storyTaskDetail({
      status: TaskStatus.Awarded,
      quotes: [storyTaskQuote({ status: QuoteStatus.Accepted })],
      orders: [startedOrder],
    }),
    inbox: { refetchThreads },
  }),
  play: async ({ canvasElement }) => {
    // The top pin shows the new booking once the view has moved on.
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-thread-pin="pin.booking"]'),
      ).toHaveTextContent(
        formatTimeSlotLabel(
          { start: startedOrder.bookedStart, end: startedOrder.bookedEnd },
          'en-GB',
        ),
      ),
    )
    await expect(refetchThreads).toHaveBeenCalledTimes(1)
  },
}

/**
 * What needs the viewer (FE-543): a "Needs you" line on the booking card
 * under the header; the card opens the sheet, which rises from the foot of
 * the conversation over the composer, with the answers (Use this time, or
 * Propose other times) and the booking's actions.
 */
async function checkNeedsYouSheet(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const card = await canvas.findByRole('button', {
    name: /^Your booking with Jordan Lee\. Needs you: Jordan Lee wants to move the booking/,
  })
  await expect(canvas.queryByRole('region', { name: 'Needs you' })).toBeNull()
  const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
  await expect(composer).toBeVisible()
  await userEvent.click(card)
  const sheet = await canvas.findByRole('dialog', { name: 'Your booking' })
  const need = within(sheet).getByRole('region', { name: 'Needs you' })
  await expect(
    within(need).getByText('Jordan Lee wants to move the booking'),
  ).toBeVisible()
  // Laid out like the quote drawer (FE-569): their times to pick from, then
  // every action at the foot at full width, and no Message (the drawer is
  // over the conversation).
  await expect(
    within(sheet).getByRole('radiogroup', { name: 'Times offered' }),
  ).toBeVisible()
  const use = within(sheet).getByRole('button', { name: 'Use this time' })
  const propose = within(sheet).getByRole('button', {
    name: 'Propose other times',
  })
  const sheetWidth = sheet.querySelector('[data-booking-sheet]')
  await expect(sheetWidth).not.toBeNull()
  for (const action of [use, propose]) {
    await expect(action.getBoundingClientRect().width).toBe(
      (sheetWidth as HTMLElement).getBoundingClientRect().width,
    )
  }
  await expect(
    within(sheet).queryByRole('button', { name: 'Message Jordan Lee' }),
  ).toBeNull()
  // Flat: no box round Needs you.
  await expect(getComputedStyle(need).borderTopWidth).toBe('0px')
  // The sheet is the conversation's: it rises from its foot, over the composer.
  const column = canvasElement.querySelector('[data-thread-column]')
  await expect(column).toContainElement(sheet)
  // Measured once it has risen.
  await waitFor(() => {
    expect(sheet.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(
      composer.getBoundingClientRect().bottom - 1,
    )
    expect(sheet.getBoundingClientRect().top).toBeLessThan(
      composer.getBoundingClientRect().top,
    )
  })
}

/**
 * thread.open with something waiting: Jordan asked to move the booking. The
 * timeline shows it as a line, the booking card says what needs the viewer,
 * and its sheet holds the answers over the composer.
 */
export const NeedsYou: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: askedThread,
    items: askedItems,
    ...FRAME,
    task: askedTask,
  }),
  play: async ({ canvasElement }) => checkNeedsYouSheet(canvasElement),
}

const invoiceItems = [
  conversationFlash(
    'invoice-1',
    FlashKind.InvoiceSent,
    'Invoice sent',
    'The worker sent an invoice for "Mount bookshelf on living room wall".',
    new Date().toISOString(),
  ),
  ...ownerItems,
]

/** The worker's side once the booked time has started: nothing sent yet. */
const sendInvoiceThread = taskThread(
  'worker',
  { attention: needs(ThreadAttentionKind.SendInvoice) },
  bookedConversation('worker'),
)

/**
 * The booked time has started (FE-641): the worker's drawer leads with Send
 * invoice at full width, then Ask to cancel booking. It opens the invoice,
 * filled in from the booking.
 */
export const BookingDrawerSendInvoice: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: sendInvoiceThread,
    items: bookedConversation('worker'),
    ...FRAME,
    height: '900px',
    task: invoicedTask('worker', 'none'),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const band = await canvas.findByRole('button', {
      name: /^Your booking with Alex Chen/,
    })
    await userEvent.click(band)
    const sheet = await canvas.findByRole('dialog', { name: 'Your booking' })
    const body = sheet.querySelector('[data-booking-sheet]') as HTMLElement
    const send = await within(sheet).findByRole('button', {
      name: 'Send invoice',
    })
    await expect(send.getBoundingClientRect().width).toBe(
      body.getBoundingClientRect().width,
    )
    await expect(
      within(sheet).getByRole('button', { name: 'Ask to cancel booking' }),
    ).toBeVisible()
    await expect(
      within(sheet).queryByRole('button', { name: 'Slide to mark Done' }),
    ).toBeNull()
  },
}

/** Forty minutes before the booked start, on the day (FE-718). */
const SOON = {
  bookedStart: new Date(Date.now() + 40 * 60_000).toISOString(),
  bookedEnd: new Date(Date.now() + 160 * 60_000).toISOString(),
}

/** The drawer's actions, in order, and which of them are green. */
async function openBookingDrawer(canvasElement: HTMLElement, band: RegExp) {
  const canvas = within(canvasElement)
  await userEvent.click(await canvas.findByRole('button', { name: band }))
  const sheet = await canvas.findByRole('dialog', { name: 'Your booking' })
  const actions = () =>
    within(sheet)
      .getAllByRole('button', {
        name: /on my way|invoice|paid|reschedule|cancel/i,
      })
      .map((button) => button.textContent)
  return { sheet, actions }
}

/**
 * On the day (FE-718): the worker's drawer leads with "I'm on my way", green
 * and at full width, and it opens the same "How far away are you?".
 */
export const BookingDrawerOnMyWay: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: taskThread('worker', {}, workerItems),
    items: workerItems,
    ...FRAME,
    height: '900px',
    task: bookedTaskWith({ ...SOON, canMarkOnTheWay: true }),
  }),
  play: async ({ canvasElement }) => {
    const { sheet, actions } = await openBookingDrawer(
      canvasElement,
      /^Your booking with Alex Chen/,
    )
    await expect(actions()).toEqual([
      'I’m on my way',
      'Reschedule',
      'Cancel booking',
    ])
    await expect(greenButtons(sheet)).toEqual(['I’m on my way'])
    await userEvent.click(
      within(sheet).getByRole('button', { name: 'I’m on my way' }),
    )
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'How far away are you?',
    })
  },
}

/** Running late: Send invoice is the green one, "I’m on my way" is outlined under it. */
export const BookingDrawerOnMyWayLate: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: sendInvoiceThread,
    items: bookedConversation('worker'),
    ...FRAME,
    height: '900px',
    task: invoicedTask('worker', 'none', { canMarkOnTheWay: true }),
  }),
  play: async ({ canvasElement }) => {
    const { sheet, actions } = await openBookingDrawer(
      canvasElement,
      /^Your booking with Alex Chen/,
    )
    await expect(actions()).toEqual([
      'Send invoice',
      'I’m on my way',
      'Ask to cancel booking',
    ])
    await expect(greenButtons(sheet)).toEqual(['Send invoice'])
  },
}

/** Newest first, as the API returns them. */
const onTheWayItems = [
  conversationFlash(
    'f-on-the-way',
    FlashKind.WorkerOnTheWay,
    'Jordan Lee is on the way',
    'Due about 13:40.',
    new Date(new Date().setHours(13, 20, 0, 0)).toISOString(),
  ),
  ...ownerItems,
]

/** The customer's side (FE-718): one line in the chat, in the API's words. */
export const OnTheWayInThread: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, onTheWayItems),
    items: onTheWayItems,
    ...FRAME,
    task: bookedTaskWith({
      ...SOON,
      onTheWay: {
        at: new Date().toISOString(),
        minutes: 20,
        dueAt: new Date(Date.now() + 20 * 60_000).toISOString(),
      },
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    await expect(
      await within(log).findByText('Jordan Lee is on the way'),
    ).toBeVisible()
    await expect(within(log).getByText('Due about 13:40.')).toBeVisible()
    // The newest line: nothing comes after it.
    await expect(log).toHaveTextContent(/Due about 13:40\.$/)
  },
}

/**
 * The customer's side with an invoice to pay: the newest "Invoice sent" line
 * carries the invoice as a card (total, where it stands, how to pay). The
 * card opens the booking's drawer, which shows the invoice in full and its
 * one action for the customer, Dispute invoice.
 */
export const InvoiceInThread: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread(
      'owner',
      { attention: needs(ThreadAttentionKind.PayInvoice) },
      invoiceItems,
    ),
    items: invoiceItems,
    ...FRAME,
    height: '900px',
    task: invoicedTask('owner', 'sent'),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const card = await canvas.findByRole('button', {
      name: 'Invoice, £110, Sent. Open it.',
    })
    await expect(within(card).getByText('Cash')).toBeVisible()
    await userEvent.click(card)
    const sheet = await canvas.findByRole('dialog', { name: 'Your booking' })
    await within(sheet).findByText(
      'A payment request from Jordan Lee. Slashie does not take or hold payment. Not a VAT invoice.',
    )
    await expect(
      within(sheet)
        .getAllByRole('button', { name: /invoice|cancel/i })
        .map((button) => button.textContent),
    ).toEqual(['Dispute invoice', 'Ask to cancel booking'])
  },
}

/** Phones: the same ask; the pin stays above the composer and the newest message stays in view. */
export const PhoneNeedsYou: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: messagesStory({
    viewer: 'owner',
    thread: askedThread,
    items: askedItems,
    task: askedTask,
    height: '560px',
  }),
  play: async ({ canvasElement }) => checkNeedsYouSheet(canvasElement),
}

/** A long name at the head of the booking's sheet, on a small phone: two lines beside the price. */
export const PhoneLongNameBooking: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: messagesStory({
    viewer: 'owner',
    thread: longNamesThread(),
    items: ownerItems,
    task: {
      ...bookedTask,
      quotes: [
        storyTaskQuote({
          status: QuoteStatus.Accepted,
          worker: longNameWorker,
        }),
      ],
    },
    height: '560px',
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: /^Your booking with/ }),
    )
    const sheet = await canvas.findByRole('dialog', { name: 'Your booking' })
    const body = sheet.querySelector('[data-booking-sheet]') as HTMLElement
    const name = within(body).getByText(LONG_NAME)
    const price = within(body).getByText('£85')
    // Rounded: the sheet may still be rising.
    await expect(Math.round(name.getBoundingClientRect().height)).toBe(40)
    await expect(boxOf(price).left).toBeGreaterThan(boxOf(name).right)
    expectPx(boxOf(price).right, boxOf(body).right, 'the price is at the right')
    await expect(body.scrollWidth).toBe(body.clientWidth)
  },
}

/**
 * thread.bookedByOther: someone else was booked (BE-113). The worker's quote
 * stays pending and no message tells them, so the thread says so quietly: the
 * top pin says "Booked by someone else", and the composer line replaces "You
 * can message here once a quote is accepted". No new line in the log; the
 * worker's own quote card there says it too, not "Awaiting reply" (BE-116).
 */
export const WorkerBookedByOther: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: taskThread('worker', { canSend: false }, pendingItems),
    items: pendingItems,
    ...FRAME,
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.Booked,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    await expect(
      await canvas.findByText(
        'Booked by someone else. You can’t message here.',
      ),
    ).toBeVisible()
    await expect(
      canvas.queryByText('You can message here once a quote is accepted.'),
    ).toBeNull()
    // The top pin's headline and the quote card's status.
    await expect(canvas.getAllByText('Booked by someone else')).toHaveLength(2)
    // Quiet: the log holds only the quote the worker sent, and nothing new.
    await expect(within(log).getByText('Booked by someone else')).toBeVisible()
    await expect(within(log).queryByText('Awaiting reply')).toBeNull()
    // The quote's own line (FE-567) heads its card; no other event.
    await expect(
      log.querySelectorAll(
        '[data-flash-line]:not([data-flash-line="QUOTE_RECEIVED"])',
      ),
    ).toHaveLength(0)
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/**
 * thread.completedByOther: someone else's job was completed (BE-113). The
 * pin says "Task completed", and so do the quote card and the composer line.
 */
export const WorkerTaskCompleted: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: taskThread('worker', { canSend: false }, pendingItems),
    items: pendingItems,
    ...FRAME,
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.Completed,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('Task completed. You can’t message here.'),
    ).toBeVisible()
    // The top pin's headline and the quote card's status.
    await expect(canvas.getAllByText('Task completed')).toHaveLength(2)
    await expect(
      within(await canvas.findByRole('log')).queryByText('Awaiting reply'),
    ).toBeNull()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/**
 * thread.otherBookingEnded: the booking was cancelled and the owner hasn't
 * reopened the task (BE-116). The worker's quote stays pending and counts if
 * it is reopened, so the pin, the quote card and the composer line say
 * "Booking cancelled", and nothing new is added to the log.
 */
export const WorkerOtherBookingEnded: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    thread: taskThread('worker', { canSend: false }, pendingItems),
    items: pendingItems,
    ...FRAME,
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.None,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    await expect(
      await canvas.findByText(
        'Booking cancelled. You can’t message here for now.',
      ),
    ).toBeVisible()
    await expect(
      canvas.queryByText('You can message here once a quote is accepted.'),
    ).toBeNull()
    // The top pin's headline and the quote card's status.
    await expect(canvas.getAllByText('Booking cancelled')).toHaveLength(2)
    await expect(within(log).getByText('Booking cancelled')).toBeVisible()
    await expect(within(log).queryByText('Awaiting reply')).toBeNull()
    // The quote's own line (FE-567) heads its card; no other event.
    await expect(
      log.querySelectorAll(
        '[data-flash-line]:not([data-flash-line="QUOTE_RECEIVED"])',
      ),
    ).toHaveLength(0)
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/** zh-HK: the same line once the booking ended. */
export const ZhHkWorkerOtherBookingEnded: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/messages' } } },
  decorators: [
    ...messagesStory({
      viewer: 'worker',
      thread: taskThread('worker', { canSend: false }, pendingItems),
      items: pendingItems,
      ...FRAME,
      task: storyTaskDetail({
        status: TaskStatus.Awarded,
        bookingStatus: TaskBookingStatus.None,
        quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
      }),
    }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('預約已取消。你暫時無法在此傳送訊息。'),
    ).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/** zh-HK: the same line when someone else is booked. */
export const ZhHkWorkerBookedByOther: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/messages' } } },
  decorators: [
    ...messagesStory({
      viewer: 'worker',
      thread: taskThread('worker', { canSend: false }, pendingItems),
      items: pendingItems,
      ...FRAME,
      task: storyTaskDetail({
        status: TaskStatus.Awarded,
        bookingStatus: TaskBookingStatus.Booked,
        quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
      }),
    }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('已由其他人預約。你無法在此傳送訊息。'),
    ).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/**
 * thread.locked: the poster's side once someone is booked (BE-113): this
 * worker's quote stays pending, but only an open task can accept one, so the
 * card has no Accept.
 */
export const OwnerBookedElsewhere: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', { canSend: false }, pendingItems),
    items: pendingItems,
    ...FRAME,
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      quotes: storyQuotes(QuoteStatus.Pending, QuoteStatus.Accepted),
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await within(await canvas.findByRole('log')).findByText('Awaiting reply')
    await expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/** thread.blocked: the viewer blocked the other person: the notice says so and offers no composer. */
export const BlockedByMe: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread(
      'owner',
      { blockedByMe: true, canSend: false },
      ownerItems,
    ),
    items: ownerItems,
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        'You blocked Jordan Lee. Unblock them to send messages.',
      ),
    ).toBeVisible()
  },
}

const PAUSED = 'Messaging is paused while this account or task is suspended.'

/** Jordan's account is suspended: the booking is frozen (BE-108). */
const frozenBooking = bookedTaskWith({
  bookedStart: '2030-06-10T14:00:00.000Z',
  bookedEnd: '2030-06-10T16:00:00.000Z',
  counterpartySuspension: {
    role: OrderPartyRole.Worker,
    name: 'Jordan Lee',
    canReopen: true,
  },
})

/**
 * thread.suspended: the booked worker's account is suspended, so `canSend`
 * is false and nothing needs the owner: the composer says messaging is
 * paused (not "once a quote is accepted"), and the menu has no booking
 * actions.
 */
export const SuspendedBooking: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', { canSend: false }, ownerItems),
    items: ownerItems,
    ...FRAME,
    task: frozenBooking,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(PAUSED)).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
    await expect(
      canvas.queryByText('You can message here once a quote is accepted.'),
    ).toBeNull()
    await expect(canvasElement.querySelector('[data-bottom-pin]')).toBeNull()
  },
}

/**
 * thread.suspended before a booking: the owner's task Slashie suspended.
 * The quote card shows its status, with no Accept.
 */
export const SuspendedOpenTask: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread(
      'owner',
      { canSend: false, otherParty: null, attention: null },
      pendingItems,
    ),
    items: pendingItems,
    ...FRAME,
    task: storyTaskDetail({
      suspension: { bySlashie: true, posterSuspended: false },
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(PAUSED)).toBeVisible()
    const log = await canvas.findByRole('log')
    await expect(within(log).getByText('Awaiting reply')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
  },
}

/** zh-HK: messaging paused while suspended. */
export const ZhHkSuspended: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/messages' } } },
  decorators: [
    ...messagesStory({
      viewer: 'owner',
      thread: taskThread('owner', { canSend: false }, ownerItems),
      items: ownerItems,
      ...FRAME,
      task: frozenBooking,
    }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        '帳戶或任務暫停期間，訊息功能會暫停。',
      ),
    ).toBeVisible()
  },
}

/**
 * A worker's Task cancelled and Task reopened flashes (BE-108) are plain
 * centred lines with the API's title and body, not cards.
 */
export const TaskCancelledAndReopenedLines: Story = {
  decorators: (() => {
    const quote = jordanQuote({ status: QuoteStatus.Pending })
    const items = [
      conversationFlash(
        'tr-2',
        FlashKind.TaskReopened,
        'Task reopened',
        'Alex reopened "Mount bookshelf on living room wall". Your quote is live again.',
        new Date().toISOString(),
        { quoteId: quote.id, quote },
      ),
      conversationFlash(
        'tc-1',
        FlashKind.TaskCancelled,
        'Task cancelled',
        'Alex cancelled "Mount bookshelf on living room wall".',
        new Date(Date.now() - 60_000).toISOString(),
        { quoteId: quote.id, quote },
      ),
      ...pendingItems,
    ]
    return messagesStory({
      viewer: 'worker',
      thread: taskThread('worker', { canSend: false }, items),
      items,
      ...FRAME,
    })
  })(),
  play: async ({ canvasElement }) => {
    const log = within(await within(canvasElement).findByRole('log'))
    for (const kind of [FlashKind.TaskCancelled, FlashKind.TaskReopened]) {
      await expect(
        canvasElement.querySelector(`[data-flash-line="${kind}"]`),
      ).not.toBeNull()
      await expect(
        canvasElement.querySelector(`[data-flash-card="${kind}"]`),
      ).toBeNull()
    }
    await expect(log.getByText('Task reopened')).toBeVisible()
    await expect(
      log.getByText(
        'Alex reopened "Mount bookshelf on living room wall". Your quote is live again.',
      ),
    ).toBeVisible()
    await expect(log.getByText('Task cancelled')).toBeVisible()
  },
}

/** thread.system: the Slashie announcements thread: read-only, no pins. */
export const Announcements: Story = {
  args: { threadId: 't-system' },
  decorators: messagesStory({
    viewer: 'owner',
    thread: systemThread(),
    items: systemAnnouncements(),
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        'Announcements from Slashie. You can’t reply here.',
      ),
    ).toBeVisible()
    await expect(canvasElement.querySelector('[data-thread-pin]')).toBeNull()
    await expect(canvasElement.querySelector('[data-bottom-pin]')).toBeNull()
  },
}

/** A review prompt after the job: its line links to the review. */
export const ReviewPrompt: Story = {
  decorators: (() => {
    const items = [
      conversationFlash(
        'r-1',
        FlashKind.ReviewPrompt,
        'How did it go?',
        'Leave a review for Jordan Lee.',
        new Date().toISOString(),
        { orderId: 'order-detail-1' },
      ),
      ...ownerItems,
    ]
    return messagesStory({
      viewer: 'owner',
      thread: taskThread('owner', {}, items),
      items,
      ...BOOKED,
    })
  })(),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('link', {
        name: 'Leave a review',
      }),
    ).toBeVisible()
  },
}

/** A full page of history: Load earlier appears above the oldest message. */
export const LongHistory: Story = {
  decorators: (() => {
    const items = manyMessages('owner', 50)
    return messagesStory({
      viewer: 'owner',
      thread: taskThread('owner', {}, items),
      items,
      ...BOOKED,
    })
  })(),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', {
        name: 'Load earlier',
      }),
    ).toBeVisible()
  },
}

/** The box the conversation scrolls in. */
function timelineOf(log: HTMLElement) {
  let box = log
  while (getComputedStyle(box).overflowY !== 'auto')
    box = box.parentElement as HTMLElement
  return box
}

const THREE_LINES = 'One{Shift>}{Enter}{/Shift}two{Shift>}{Enter}{/Shift}three'

/**
 * A phone's keyboard opens and closes, and the message box grows: who reads
 * the newest message still sees it, and who has scrolled up keeps the line
 * they had at the bottom edge. A keyboard leaves an upright phone tall enough
 * for the usual spacing.
 */
export const KeepsTheReadersPlace: Story = {
  ...viewportAt(390, 844),
  decorators: (() => {
    const items = manyMessages('owner', 50)
    return messagesStory({
      viewer: 'owner',
      thread: taskThread('owner', {}, items),
      items,
      task: bookedTask,
      height: 'var(--story-h, 844px)',
    })
  })(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const timeline = timelineOf(await canvas.findByRole('log'))
    const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
    const column = canvasElement.querySelector(
      '[data-thread-column]',
    ) as Element
    const underBox = () =>
      column.getBoundingClientRect().bottom -
      composer.getBoundingClientRect().bottom
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-thread-pin="pin.booking"]'),
      ).toBeVisible(),
    )
    const tall = timeline.clientHeight
    const fromEnd = () =>
      Math.round(
        timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight,
      )
    /** The timeline has changed size and the reader is back where they were. */
    const settles = async (shorter: boolean, up: number) => {
      await waitFor(() => expect(timeline.clientHeight < tall).toBe(shorter))
      // Within 1: the heights are fractions.
      await waitFor(() =>
        expect(Math.abs(fromEnd() - up)).toBeLessThanOrEqual(1),
      )
      // The page hears of a scroll on the next frame: nobody scrolls and opens
      // the keyboard in one.
      await new Promise((done) => requestAnimationFrame(done))
    }

    for (const up of [0, 300]) {
      timeline.scrollTop = timeline.scrollHeight - timeline.clientHeight - up
      await settles(false, up)
      // 336 of the 844 is an iPhone's keyboard.
      canvasElement.style.setProperty('--story-h', '508px')
      await settles(true, up)
      expectPx(underBox(), 12)
      canvasElement.style.removeProperty('--story-h')
      await settles(false, up)
      expectPx(underBox(), 12)

      await userEvent.type(composer, THREE_LINES)
      await settles(true, up)
      await userEvent.clear(composer)
      await settles(false, up)
    }

    // Where a browser has no `field-sizing` the box folds up to measure itself
    // on every key.
    timeline.scrollTop = timeline.scrollHeight
    await settles(false, 0)
    composer.style.setProperty('field-sizing', 'fixed')
    await userEvent.type(composer, THREE_LINES)
    await settles(true, 0)
  },
}

/**
 * A phone held sideways with its keyboard open: the header, the booking and
 * the message box take less of the height, their buttons stay 44 tall, and
 * Send stays on the screen while the message grows.
 */
export const ShortScreen: Story = {
  ...viewportAt(844, 390),
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    task: bookedTask,
    height: '200px',
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const composer = await canvas.findByRole('textbox', {
      name: 'Message Jordan Lee',
    })
    const send = canvas.getByRole('button', { name: 'Send' })
    const back = canvas.getByRole('link', { name: 'Back to messages' })
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-thread-pin="pin.booking"]'),
      ).toBeVisible(),
    )
    const column = canvasElement.querySelector(
      '[data-thread-column]',
    ) as Element
    const bottomOf = (el: Element) => el.getBoundingClientRect().bottom
    for (const control of [composer, send, back]) {
      expectPx(control.getBoundingClientRect().height, 44)
    }
    // 6 above and below the row, where a taller screen has 12.
    expectPx(bottomOf(column) - bottomOf(composer), 6)

    await userEvent.type(composer, THREE_LINES)
    await expect(composer.getBoundingClientRect().height).toBeGreaterThan(80)
    await expect(getComputedStyle(composer).maxHeight).toBe('88px')
    await expect(bottomOf(send)).toBeLessThanOrEqual(bottomOf(column))
  },
}

/**
 * The same phone with a taller keyboard: the box stops at two lines, so that
 * it and Send stay above the keyboard however long the message is.
 */
export const TightScreen: Story = {
  ...ShortScreen,
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    task: bookedTask,
    height: '181px',
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const composer = await canvas.findByRole('textbox', {
      name: 'Message Jordan Lee',
    })
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-thread-pin="pin.booking"]'),
      ).toBeVisible(),
    )
    await userEvent.type(composer, THREE_LINES)
    expectPx(composer.getBoundingClientRect().height, 64)
    for (const part of [composer, canvas.getByRole('button', { name: 'Send' })])
      await expect(part.getBoundingClientRect().bottom).toBeLessThanOrEqual(181)
  },
}

/** Long and multi-line messages wrap inside their bubbles. */
export const LongMessages: Story = {
  decorators: (() => {
    const items = [
      conversationMessage(
        'owner',
        'worker',
        'long-2',
        'Quick note before Saturday.\nI will park the van outside number 12 and need about two hours.\nIf the bookshelf has not been unpacked yet, please leave it flat in the hallway.',
        new Date().toISOString(),
      ),
      conversationMessage(
        'owner',
        'owner',
        'long-1',
        'Thank you. A very long unbroken link that must not stretch the bubble: https://example.com/guides/mounting-a-bookshelf-on-a-plasterboard-wall-with-the-right-fixings',
        new Date().toISOString(),
      ),
    ]
    return messagesStory({
      viewer: 'owner',
      thread: taskThread('owner', {}, items),
      items,
      ...BOOKED,
    })
  })(),
}

/** Phones: the conversation fills the screen. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    task: bookedTask,
    height: '560px',
  }),
}

/** thread.loading: the request has not settled: skeleton bubbles, no header. */
export const Loading: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    threadRequest: 'loading',
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('Loading messages…'),
    ).toBeInTheDocument()
    await expect(
      canvasElement.querySelector('[aria-busy="true"]'),
    ).not.toBeNull()
    await expect(canvas.queryByRole('log')).toBeNull()
  },
}

/** thread.none: desktop with no conversation picked. */
export const NothingPicked: Story = {
  args: { threadId: null },
  decorators: messagesStory({ viewer: 'owner', ...FRAME }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        'Choose a conversation to read it.',
      ),
    ).toBeVisible()
  },
}

/** thread.notFound: not your conversation (the API answers FORBIDDEN): no Try again, a way back. */
export const NotAvailable: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    threadRequest: 'forbidden',
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('This conversation isn’t available'),
    ).toBeVisible()
    await expect(
      canvas.getByText(
        'It may have been removed, or you no longer have access.',
      ),
    ).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Try again' })).toBeNull()
    await expect(
      canvas.getByRole('link', { name: 'Back to messages' }),
    ).toHaveAttribute('href', '/messages')
  },
}

/** thread.loadError: the request failed: an error with Try again and a way back. */
export const LoadError: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    threadRequest: 'failed',
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Couldn’t load your messages.',
    )
    await expect(
      canvas.getByRole('button', { name: 'Try again' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Back to messages' }),
    ).toBeVisible()
  },
}

/** Writes a message and sends it; returns the conversation's log. */
async function sendMessage(canvasElement: HTMLElement, text: string) {
  const canvas = within(canvasElement)
  const log = await canvas.findByRole('log')
  const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
  await userEvent.type(composer, text)
  await userEvent.click(canvas.getByRole('button', { name: 'Send' }))
  return { canvas, log, composer }
}

const SENT_TEXT = 'I can come at 3pm'

/**
 * Motion group B (Ryan 22 Nov): a sent message is in the conversation at
 * once, before the server answers (here it never does), and the box is empty
 * for the next one. It looks like any message of yours: no spinner, no mark.
 */
export const SendsAtOnce: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
  }),
  play: async ({ canvasElement }) => {
    const { canvas, log, composer } = await sendMessage(
      canvasElement,
      SENT_TEXT,
    )
    // In the conversation in the same breath (it fades in over 150ms).
    const bubble = within(log).getByText(SENT_TEXT)
    await waitFor(() => expect(bubble).toBeVisible())
    await expect(bubble.closest('[data-unsent]')).toHaveAttribute(
      'data-unsent',
      'sending',
    )
    // It is the newest thing in the conversation.
    await expect(log.lastElementChild).toContainElement(bubble)
    await expect(composer).toHaveValue('')
    await expect(canvas.getByRole('button', { name: 'Send' })).toBeDisabled()
    await expect(within(log).queryByText(/Not sent/)).toBeNull()
    // A second one goes straight after it: nothing was waited for.
    await userEvent.type(composer, 'See you then')
    await userEvent.click(canvas.getByRole('button', { name: 'Send' }))
    await expect(log.lastElementChild).toHaveTextContent('See you then')
  },
}

/**
 * The server confirms: its own item takes the place of the one written, with
 * no second bubble and no gap in between.
 */
export const SendConfirms: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
    responses: {
      SendMessage: sentMessageResponse(
        conversationMessage(
          'owner',
          'owner',
          'm-sent',
          SENT_TEXT,
          new Date().toISOString(),
        ),
      ),
    },
  }),
  play: async ({ canvasElement }) => {
    const { log } = await sendMessage(canvasElement, SENT_TEXT)
    await waitFor(() => expect(within(log).getByText(SENT_TEXT)).toBeVisible())
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-unsent]')).toBeNull(),
    )
    await expect(within(log).getAllByText(SENT_TEXT)).toHaveLength(1)
  },
}

/**
 * It did not go (Ryan 22 Nov: "Stays, tap to retry"): the message stays where
 * it is with "Not sent. Tap to try again." under it, and a tap sends it again.
 */
export const SendFails: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
    responses: { SendMessage: { kind: 'networkError' } },
  }),
  play: async ({ canvasElement }) => {
    const { log, composer } = await sendMessage(canvasElement, SENT_TEXT)
    const retry = await within(log).findByRole('button', {
      name: 'Not sent. Tap to try again.',
    })
    // The words are still in the conversation, not back in the box. (A
    // failure can come back before the 150ms arrival has finished.)
    await waitFor(() => expect(within(log).getByText(SENT_TEXT)).toBeVisible())
    await expect(composer).toHaveValue('')
    await expect(retry.closest('[data-unsent]')).toHaveAttribute(
      'data-unsent',
      'failed',
    )
    // 44 to tap, though the line is 16 tall.
    await expect(retry.getBoundingClientRect().height).toBeGreaterThanOrEqual(
      44,
    )
    // A tap sends it again: the line goes while it is on its way, and comes
    // back when it fails again. Still one message.
    await userEvent.click(retry)
    await within(log).findByRole('button', {
      name: 'Not sent. Tap to try again.',
    })
    await expect(within(log).getAllByText(SENT_TEXT)).toHaveLength(1)
  },
}

/**
 * The server says no for a reason a retry can't fix (the task is suspended):
 * the line gives the reason, and there is nothing to tap.
 */
export const SendRefused: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
    responses: {
      SendMessage: { kind: 'graphqlError', code: 'TASK_SUSPENDED' },
    },
  }),
  play: async ({ canvasElement }) => {
    const { log } = await sendMessage(canvasElement, SENT_TEXT)
    await within(log).findByText(
      'Not sent. This task is suspended, so it can’t be changed.',
    )
    await waitFor(() => expect(within(log).getByText(SENT_TEXT)).toBeVisible())
    await expect(
      within(log).queryByRole('button', { name: /Not sent/ }),
    ).toBeNull()
  },
}

/** zh-HK: the line under a message that did not go. */
export const SendFailsChinese: Story = {
  decorators: [
    ...messagesStory({
      viewer: 'owner',
      thread: taskThread('owner', {}, ownerItems),
      items: ownerItems,
      ...BOOKED,
      responses: { SendMessage: { kind: 'networkError' } },
    }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  parameters: {
    nextjs: { navigation: { pathname: `/zh-hk/messages/${STORY_THREAD_ID}` } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    const composer = canvas.getByRole('textbox')
    await userEvent.type(composer, '我三點到')
    await userEvent.click(canvas.getByRole('button', { name: '傳送' }))
    await within(log).findByRole('button', {
      name: '未能傳送，點一下再試一次。',
    })
  },
}

// ---------------------------------- what happens after it has loaded (FE-747)

/**
 * The story's own API for one conversation, so a test can say when the thread
 * arrives, when an older page does, and what lands while it is being read.
 */
function liveThread(
  thread: ThreadFieldsFragment,
  items: readonly ThreadItemFieldsFragment[],
  {
    older = [],
    askAi = false,
  }: { older?: readonly ThreadItemFieldsFragment[]; askAi?: boolean } = {},
) {
  let client: ApolloClient
  let releaseThread = () => {}
  let releaseOlder = () => {}
  let refuseOlder = () => {}
  let gates: { thread: Promise<void>; older: Promise<void> }
  const variables = { threadId: thread.id, first: 50 }
  const link = new ApolloLink((operation) => {
    if (operation.operationName === 'SendMessage') {
      return throwError(() => new TypeError('Network request failed'))
    }
    if (operation.operationName === 'AskAiEnabled') {
      return of({ data: { askAiEnabled: askAi } })
    }
    if (operation.operationName !== 'MessageThread') return NEVER
    const before = Boolean(operation.variables.before)
    const data = threadData(thread, before ? older : items)
    return from(
      (before ? gates.older : gates.thread).then(() =>
        of({ data }).toPromise(),
      ),
    ) as ReturnType<typeof of>
  })
  const decorator: Decorator = (Story) => {
    const storyClient = useApolloClient()
    useState(() => {
      client = storyClient
      gates = {
        thread: new Promise<void>((done) => {
          releaseThread = done
        }),
        older: new Promise<void>((done, fail) => {
          releaseOlder = done
          refuseOlder = () => fail(new TypeError('Network request failed'))
        }),
      }
      // As the app's cache pages it: `before` adds older items.
      ;(client.cache as InMemoryCache).policies.addTypePolicies({
        Query: {
          fields: {
            threadItems: {
              keyArgs: ['threadId'],
              merge: (
                existing: Reference[] | undefined,
                incoming: Reference[],
                { args },
              ) =>
                args?.before ? [...(existing ?? []), ...incoming] : incoming,
            },
          },
        },
      })
      client.setLink(link)
    })
    return <Story />
  }
  return {
    decorator,
    arrive: () => releaseThread(),
    arriveOlder: () => releaseOlder(),
    refuseOlder: () => refuseOlder(),
    /** An item lands, as the live connection adds it. */
    receive(item: ThreadItemFieldsFragment) {
      const [row] = (threadData(thread, [item]) as MessageThreadQuery)
        .threadItems
      client.cache.updateQuery<MessageThreadQuery>(
        { query: MessageThread, variables },
        (prev) =>
          prev ? { ...prev, threadItems: [row, ...prev.threadItems] } : prev,
      )
    },
  }
}

const fromThem = (id: string, body: string) =>
  conversationMessage('owner', 'worker', id, body, new Date().toISOString())

const history = manyMessages('owner', 50)
const historyThread = taskThread('owner', {}, history)

const fromEndOf = (timeline: HTMLElement) =>
  Math.round(timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight)

/** The page hears of a scroll on the next frame. */
const frame = () =>
  new Promise((done) => requestAnimationFrame(() => done(undefined)))

const reading = liveThread(historyThread, history)

/**
 * A message from the other person follows a reader at the end. One who is
 * reading back is not moved: "New message" shows over the foot of the
 * timeline, takes them there, and goes once the end is reached by any road.
 * Your own message always goes to the end.
 */
export const ReadingBackStaysPut: Story = {
  ...viewportAt(390, 844),
  decorators: [
    reading.decorator,
    ...messagesStory({
      viewer: 'owner',
      thread: historyThread,
      items: history,
      task: bookedTask,
      height: '600px',
      threadRequest: 'loading',
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    reading.arrive()
    const log = await canvas.findByRole('log')
    const timeline = timelineOf(log)
    const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
    const button = () => canvas.queryByRole('button', { name: 'New message' })
    const shows = () => waitFor(() => expect(button()).toBeVisible())
    const goes = () => waitFor(() => expect(button()).toBeNull())
    // A smooth scroll up a long history can take over a second.
    const atEnd = () =>
      waitFor(() => expect(fromEndOf(timeline)).toBeLessThanOrEqual(1), {
        timeout: 4000,
      })
    const readBack = async () => {
      timeline.scrollTop = 1000
      await frame()
      await frame()
    }
    await atEnd()

    reading.receive(fromThem('in-1', 'At the end of the road'))
    await within(log).findByText('At the end of the road')
    await atEnd()
    await expect(button()).toBeNull()

    await readBack()
    const height = timeline.clientHeight
    reading.receive(fromThem('in-2', 'While you were reading'))
    await shows()
    await expect(timeline.scrollTop).toBe(1000)
    await expect(timeline.clientHeight).toBe(height)
    // The log has read the message: the button is not read out, and nothing
    // moved focus.
    await expect(button()?.closest('[aria-live], [role=log]')).toBeNull()
    await expect(document.activeElement).toBe(document.body)

    // A press goes to the end and keeps focus where it was.
    composer.focus()
    await userEvent.click(button() as HTMLElement)
    await atEnd()
    await goes()
    await expect(composer).toHaveFocus()

    // By keyboard, focus is left on the newest message.
    await readBack()
    reading.receive(fromThem('in-3', 'Are you there?'))
    await shows()
    button()?.focus()
    await userEvent.keyboard('{Enter}')
    await atEnd()
    await goes()
    await expect(document.activeElement).toHaveTextContent('Are you there?')

    // Scrolling down by hand is a road too.
    await readBack()
    reading.receive(fromThem('in-4', 'One more'))
    await shows()
    timeline.scrollTop = timeline.scrollHeight
    await goes()

    // Your own goes to the end from anywhere, though it fails to send, and a
    // reader at the end still follows the other person past it.
    await readBack()
    await userEvent.type(composer, 'On my way down')
    await userEvent.click(canvas.getByRole('button', { name: 'Send' }))
    await atEnd()
    await within(log).findByRole('button', {
      name: 'Not sent. Tap to try again.',
    })
    await atEnd()
    reading.receive(fromThem('in-5', 'Still here'))
    await within(log).findByText('Still here')
    await atEnd()
    await expect(button()).toBeNull()
  },
}

const sideways = liveThread(historyThread, history)

/**
 * A phone held sideways with its keyboard open leaves the messages less tall
 * than "New message" is: it waits for the keyboard to close, and never covers
 * the booking.
 */
export const NewMessageWaitsForRoom: Story = {
  ...viewportAt(844, 390),
  decorators: [
    sideways.decorator,
    ...messagesStory({
      viewer: 'owner',
      thread: historyThread,
      items: history,
      task: bookedTask,
      height: 'var(--story-h, 390px)',
      threadRequest: 'loading',
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    sideways.arrive()
    const timeline = timelineOf(await canvas.findByRole('log'))
    const button = () => canvas.queryByRole('button', { name: 'New message' })
    await waitFor(() => expect(fromEndOf(timeline)).toBeLessThanOrEqual(1))
    timeline.scrollTop = 1000
    await frame()
    await frame()
    canvasElement.style.setProperty('--story-h', '181px')
    await waitFor(() => expect(timeline.clientHeight).toBeLessThan(56))
    sideways.receive(fromThem('in-1', 'Running late'))
    await within(timeline).findByText('Running late')
    await frame()
    await expect(button()).toBeNull()
    canvasElement.style.removeProperty('--story-h')
    await waitFor(() => expect(button()).toBeVisible())
  },
}

const paging = liveThread(historyThread, history, {
  older: [1, 2, 3].map((n) =>
    conversationMessage(
      'owner',
      'worker',
      `old-${n}`,
      `From long ago ${n}`,
      new Date(Date.now() - 90 * 86_400_000).toISOString(),
    ),
  ),
})

/**
 * Load earlier: the older page is not read out, one polite line says it has
 * come, and when the button goes with the last page, focus moves to the
 * message that was first, which stays where it was on the screen.
 */
export const LoadsEarlierQuietly: Story = {
  decorators: [
    paging.decorator,
    ...messagesStory({
      viewer: 'owner',
      thread: historyThread,
      items: history,
      task: bookedTask,
      height: '600px',
      threadRequest: 'loading',
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    paging.arrive()
    const log = await canvas.findByRole('log')
    const timeline = timelineOf(log)
    const load = await canvas.findByRole('button', { name: 'Load earlier' })
    // Measured once the messages have risen into place.
    await waitFor(() =>
      expect(log.parentElement?.getAnimations()).toHaveLength(0),
    )
    await waitFor(() => expect(fromEndOf(timeline)).toBeLessThanOrEqual(1))
    timeline.scrollTop = 0
    await frame()
    const first = log.querySelector(':scope > :not([data-day])') as HTMLElement
    const top = () => first.getBoundingClientRect().top
    const before = top()

    load.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(log).toHaveAttribute('aria-live', 'off'))
    await expect(load).toHaveFocus()
    paging.arriveOlder()
    await within(log).findByText('From long ago 1')
    const said = await canvas.findByText('Earlier messages loaded')
    await expect(said.closest('[aria-live]')).toHaveAttribute(
      'aria-live',
      'polite',
    )
    await expect(log).not.toContainElement(said)
    await expect(log).not.toHaveAttribute('aria-live')
    await expect(load).not.toBeInTheDocument()
    await expect(first).toHaveFocus()
    expectPx(top(), before, 'the first message holds its place')
    await expect(
      canvas.queryByRole('button', { name: 'New message' }),
    ).toBeNull()
  },
}

/** Presses Load earlier at the top of the thread; the older page stays away. */
async function askForEarlier(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  paging.arrive()
  const log = await canvas.findByRole('log')
  const timeline = timelineOf(log)
  await waitFor(() =>
    expect(log.parentElement?.getAnimations()).toHaveLength(0),
  )
  await waitFor(() => expect(fromEndOf(timeline)).toBeLessThanOrEqual(1))
  timeline.scrollTop = 0
  await frame()
  await userEvent.click(canvas.getByRole('button', { name: 'Load earlier' }))
  await waitFor(() => expect(log).toHaveAttribute('aria-live', 'off'))
  return { canvas, log, timeline }
}

/**
 * A message lands while the older page is on its way: who reads back keeps the
 * line they are on, when it lands and when the page does.
 */
export const TheyWriteWhileEarlierLoads: Story = {
  decorators: LoadsEarlierQuietly.decorators,
  play: async ({ canvasElement }) => {
    const { log } = await askForEarlier(canvasElement)
    const first = log.querySelector(':scope > :not([data-day])') as HTMLElement
    const top = () => first.getBoundingClientRect().top
    const before = top()
    paging.receive(fromThem('in-1', 'A long line for them.\n'.repeat(5)))
    await within(log).findByText(/A long line for them/)
    expectPx(top(), before, 'as their message lands')
    paging.arriveOlder()
    await within(log).findByText('From long ago 1')
    await frame()
    expectPx(top(), before, 'as the older page lands')
  },
}

/** Your own message sent meanwhile took you to the end: the older page leaves you there. */
export const YouWriteWhileEarlierLoads: Story = {
  decorators: LoadsEarlierQuietly.decorators,
  play: async ({ canvasElement }) => {
    const { canvas, log, timeline } = await askForEarlier(canvasElement)
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Message Jordan Lee' }),
      'See you at two{Enter}',
    )
    await within(log).findByText('See you at two')
    await waitFor(() => expect(fromEndOf(timeline)).toBeLessThanOrEqual(1))
    paging.arriveOlder()
    await within(log).findByText('From long ago 1')
    await frame()
    await expect(fromEndOf(timeline)).toBeLessThanOrEqual(1)
  },
}

/** Load earlier that fails says so, and the button is there to try again. */
export const LoadEarlierFails: Story = {
  render: (args) => (
    <>
      <ThreadView {...args} />
      <AppToastHost />
    </>
  ),
  decorators: [
    paging.decorator,
    ...messagesStory({
      viewer: 'owner',
      thread: historyThread,
      items: history,
      task: bookedTask,
      height: '600px',
      threadRequest: 'loading',
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    paging.arrive()
    const load = await canvas.findByRole('button', { name: 'Load earlier' })
    await userEvent.click(load)
    paging.refuseOlder()
    await within(document.body).findByText('Couldn’t load your messages.')
    await waitFor(() => expect(load).not.toHaveAttribute('aria-busy'))
    await expect(load).toBeVisible()
    await expect(canvas.queryByText('Earlier messages loaded')).toBeNull()
  },
}

const ASK_AI_ON = {
  AskAiEnabled: { kind: 'data', data: { askAiEnabled: true } },
} as const

/** Where the header, the timeline and the message box start. */
function frameTops(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
  const heading = canvas.getByRole('heading', { name: 'Jordan Lee' })
  const foot = composer.closest('form')?.parentElement
  let timeline = foot?.previousElementSibling as HTMLElement
  timeline = timeline.firstElementChild as HTMLElement
  return [heading, timeline, composer].map((el) =>
    Math.round(el.getBoundingClientRect().top),
  )
}

function firstOpen() {
  const items = bookedConversation('owner')
  const thread = taskThread('owner', {}, items)
  const live = liveThread(thread, items, { askAi: true })
  return {
    live,
    decorators: [
      live.decorator,
      ...messagesStory({
        viewer: 'owner',
        thread,
        items,
        ...BOOKED,
        threadRequest: 'loading',
        inbox: { threads: [thread] },
      }),
    ],
  }
}

/** The message box before and after the thread lands. */
async function checkFirstOpen(
  canvasElement: HTMLElement,
  live: ReturnType<typeof liveThread>,
) {
  const canvas = within(canvasElement)
  // The inbox's row names it, the box is there and only the messages wait.
  await expect(
    await canvas.findByRole('heading', { name: 'Jordan Lee' }),
  ).toBeVisible()
  const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
  await expect(composer).toHaveAttribute('readonly')
  await expect(composer).toHaveAttribute('aria-disabled', 'true')
  await expect(composer).toHaveValue('')
  await expect(getComputedStyle(composer).borderBottomStyle).toBe('solid')
  await expect(canvas.getByRole('button', { name: 'Send' })).toBeDisabled()
  // Ask AI's row takes its place now, not once the messages are in (FE-769).
  await expect(
    await canvas.findByRole('button', { name: /Ask AI/ }),
  ).toBeVisible()
  await expect(canvas.getByText('Loading messages…')).toBeInTheDocument()
  await expect(canvas.queryByRole('log')).toBeNull()
  await expect(document.activeElement).toBe(document.body)
  await waitFor(() =>
    expect(
      canvasElement.querySelector('[data-thread-pin="pin.booking"]'),
    ).not.toBeNull(),
  )
  const header = canvas
    .getByRole('heading', { name: 'Jordan Lee' })
    .closest('[data-thread-column] > *') as HTMLElement
  await waitFor(() => expect(header.getAnimations()).toHaveLength(0))
  const waiting = frameTops(canvasElement)

  live.arrive()
  const log = await canvas.findByRole('log')
  await expect(composer).not.toHaveAttribute('readonly')
  await expect(composer).not.toHaveAttribute('aria-disabled')
  // The same elements, so nothing arrives a second time.
  await expect(header).toBeInTheDocument()
  await expect(header.getAnimations()).toHaveLength(0)
  return { log, header, waiting }
}

const desktopOpen = firstOpen()

/**
 * The first open of a thread: the header and the message box are drawn from
 * the inbox's row and do not move when the messages land. From `lg` the header
 * fades and the messages rise, once: a new message replays neither.
 */
export const FirstOpenHoldsTheFrame: Story = {
  ...viewportAt(1280, 900),
  decorators: desktopOpen.decorators,
  play: async ({ canvasElement }) => {
    const { log, header, waiting } = await checkFirstOpen(
      canvasElement,
      desktopOpen.live,
    )
    const body = log.parentElement as HTMLElement
    await expect(header).toHaveAttribute('data-arrives')
    await expect(
      body.getAnimations().map((a) => (a as CSSAnimation).animationName),
    ).toEqual(['thread-body-in'])
    await waitFor(() => expect(body.getAnimations()).toHaveLength(0))
    await expect(frameTops(canvasElement)).toEqual(waiting)
    await expect(fromEndOf(timelineOf(log))).toBeLessThanOrEqual(1)

    desktopOpen.live.receive(fromThem('in-1', 'Running early'))
    await within(log).findByText('Running early')
    await expect(body.getAnimations()).toHaveLength(0)
    await expect(header.getAnimations()).toHaveLength(0)
  },
}

const phoneOpen = firstOpen()

/** On a phone the pane slides in, and nothing moves inside it. */
export const PhoneFirstOpenHoldsTheFrame: Story = {
  ...viewportAt(390, 844),
  decorators: phoneOpen.decorators,
  play: async ({ canvasElement }) => {
    const { log, header, waiting } = await checkFirstOpen(
      canvasElement,
      phoneOpen.live,
    )
    await expect(header).not.toHaveAttribute('data-arrives')
    await expect(log.parentElement).not.toHaveAttribute('data-arrives')
    await expect(frameTops(canvasElement)).toEqual(waiting)
  },
}

/** A phone's answer to the one question the composer asks about pointers. */
function asAPhone() {
  const real = window.matchMedia
  window.matchMedia = (query) => {
    const list = real.call(window, query)
    return query === FINGER_MQ
      ? Object.defineProperty(list, 'matches', { value: true })
      : list
  }
  return () => {
    window.matchMedia = real
  }
}

/**
 * On a phone (FE-753) Enter makes a new line and only Send sends; the tap on
 * Send leaves focus in the box, so the keyboard stays open.
 */
export const EnterOnAPhone: Story = {
  beforeEach: asAPhone,
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
    await userEvent.type(composer, 'One{Enter}two')
    await expect(composer).toHaveValue('One\ntwo')
    await userEvent.click(canvas.getByRole('button', { name: 'Send' }))
    await within(log).findByText(/One\s+two/)
    await expect(composer).toHaveValue('')
    await expect(composer).toHaveFocus()
  },
}

/**
 * The Enter that picks a word while writing Chinese is not Send. Safari sends
 * it after the word is in, marked only by its key code.
 */
export const EnterThatPicksAWord: Story = {
  decorators: EnterOnAPhone.decorators,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('log')
    const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
    await userEvent.type(composer, '你好')
    const enter = (keyCode: number) =>
      composer.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          keyCode,
          bubbles: true,
          cancelable: true,
        }),
      )
    enter(229)
    await frame()
    await expect(composer).toHaveValue('你好')
    enter(13)
    await within(log).findByText('你好')
    await expect(composer).toHaveValue('')
  },
}

const ASK_AI_REPLY = 'Yes, right outside. The tap is on the ground floor.'

/**
 * Ask AI on a phone (FE-769): what it writes goes in the message box, over
 * what was there, and Undo brings that back. Nothing is sent.
 */
export const AskAiWritesInTheBox: Story = {
  ...viewportAt(390, 844),
  render: (args) => (
    <>
      <ThreadView {...args} />
      <AppToastHost />
    </>
  ),
  decorators: messagesStory({
    viewer: 'owner',
    pro: true,
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
    responses: {
      ...ASK_AI_ON,
      AskAiAboutThread: {
        kind: 'data',
        data: {
          askAiAboutThread: {
            text: 'A short answer to the last message.',
            message: ASK_AI_REPLY,
            suggestions: ['Make it friendlier'],
          },
        },
      },
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)
    const log = await canvas.findByRole('log')
    const composer = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
    await userEvent.type(composer, 'Yes you can')
    await userEvent.click(await canvas.findByRole('button', { name: /Ask AI/ }))
    const panel = within(await body.findByRole('dialog'))
    await userEvent.type(
      panel.getByRole('textbox'),
      'What should I reply?{Enter}',
    )
    await userEvent.click(
      await panel.findByRole('button', { name: 'Put in message box' }),
    )
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(composer).toHaveValue(ASK_AI_REPLY)
    await waitFor(() => expect(composer).toHaveFocus())
    await expect(within(log).queryByText(ASK_AI_REPLY)).toBeNull()
    await userEvent.click(await body.findByRole('button', { name: 'Undo' }))
    await expect(composer).toHaveValue('Yes you can')
  },
}

/** Without Slashie Pro the row says what it is, and can't be pressed. */
export const AskAiWithoutPro: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    thread: taskThread('owner', {}, ownerItems),
    items: ownerItems,
    ...BOOKED,
    responses: ASK_AI_ON,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: /Ask AI/ }),
    ).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Send' })).toBeVisible()
  },
}
