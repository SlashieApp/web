import {
  FlashKind,
  OrderPartyRole,
  OrderRequestKind,
  QuoteStatus,
  TaskBookingStatus,
  TaskStatus,
  ThreadAttentionKind,
} from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { greenButtons } from '@/app/(task)/helpers/taskPageRules.testing'
import {
  STORY_WORKER_ID,
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import {
  boxOf,
  expectPx,
  viewportAt,
} from '@/ui/PageContainer/pageLines.testing'
import { formatTimeSlotLabel } from '@/utils/timeSlots'

import { ThreadView } from './ThreadView'

import { messagesStory, sentMessageResponse } from './messagesStoryDecorator'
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
      name: "View Jordan Lee's profile",
    })
    await expect(card).toBeVisible()
    await expect(within(card).getByText('4.8 (12)')).toBeVisible()
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-thread-pin-loading]'),
      ).toBeNull(),
    )
    await expect(canvasElement.querySelector('[data-thread-pin]')).toBeNull()
    await expect(
      canvas.queryByText('Your task is live - reaching workers'),
    ).toBeNull()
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
      "I'm on my way",
      'Reschedule',
      'Cancel booking',
    ])
    await expect(greenButtons(sheet)).toEqual(["I'm on my way"])
    await userEvent.click(
      within(sheet).getByRole('button', { name: "I'm on my way" }),
    )
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'How far away are you?',
    })
  },
}

/** Running late: Send invoice is the green one, "I'm on my way" is outlined under it. */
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
      "I'm on my way",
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
        "Booked by someone else. You can't message here.",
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
      await canvas.findByText("Task completed. You can't message here."),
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
        "Booking cancelled. You can't message here for now.",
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
      await canvas.findByText('已由其他人預訂。你無法在此傳送訊息。'),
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
        "Announcements from Slashie. You can't reply here.",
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
    height: '190px',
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
      await canvas.findByText("This conversation isn't available"),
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
      "Couldn't load your messages.",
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
      "Not sent. This task is suspended, so it can't be changed.",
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
    await within(log).findByRole('button', { name: '未能傳送，點一下重試。' })
  },
}
