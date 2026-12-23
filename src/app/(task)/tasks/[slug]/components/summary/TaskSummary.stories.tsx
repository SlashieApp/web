import { Box, Grid, Stack } from '@chakra-ui/react'
import {
  Currency,
  OrderPartyRole,
  OrderRequestKind,
  OrderStatus,
  QuoteStatus,
  TaskBookingStatus,
  TaskStatus,
} from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  type TaskMoment,
  markTaskMoment,
  markTaskPosted,
  postedMomentStorage,
  takeTaskPosted,
} from '@/app/(task)/helpers/postedMoment/postedMoment'

import { greenButtons } from '@/app/(task)/helpers/taskPageRules.testing'
import type { OrderItem } from '@/utils/orderHelpers'

import { withTaskDetailStory } from '../../helpers/taskDetailStoryDecorator'
import {
  STORY_OWNER_ID,
  STORY_WORKER_ID,
  type TaskDetailStoryConfig,
  storyInvoiceOrder,
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from '../../helpers/taskDetailStoryFixtures'
import { TaskDetailMainCta } from '../layout/TaskDetailMainCta'
import { TaskHelpCard } from '../overview/TaskHelpCard'
import { TaskSummary } from './TaskSummary'

/**
 * The summary as the page lays it out: the main button top right (pinned at
 * the bottom on phones), the summary, and Help & actions with the view's
 * booking actions. Phones get Help & actions from the title's menu; it shows
 * here at every width so each view's actions are visible.
 */
function SummaryScene() {
  return (
    <Stack gap={5}>
      <Box alignSelf="flex-end" w="min(580px, 50%)">
        <TaskDetailMainCta />
      </Box>
      <Grid
        templateColumns={{ base: '1fr', lg: 'minmax(0, 2fr) minmax(0, 1fr)' }}
        gap={6}
        alignItems="start"
      >
        <TaskSummary />
        <TaskHelpCard />
      </Grid>
    </Stack>
  )
}

/**
 * One story per view, named after it (see `views/README.md`). Owner stories
 * can render the guest view on first load; reload the frame.
 */
const meta: Meta<typeof TaskSummary> = {
  title: 'Task detail/Summary/TaskSummary',
  component: TaskSummary,
  render: () => <SummaryScene />,
  parameters: { layout: 'padded' },
}

export default meta
type Story = StoryObj<typeof meta>

const FUTURE = '2030-06-10T14:00:00.000Z'
const FUTURE_END = '2030-06-10T16:00:00.000Z'
const AT = '2026-10-15T10:00:00.000Z'

const otherWorker = {
  id: 'worker-detail-2',
  profile: { name: 'Sam Taylor', avatarUrl: null },
  worker: { id: 'worker-profile-2', isVerified: false, title: null },
}

function quotes(mine: QuoteStatus | null, other: QuoteStatus) {
  return [
    ...(mine ? [storyTaskQuote({ status: mine })] : []),
    storyTaskQuote({
      id: 'quote-detail-2',
      workerUserId: 'worker-detail-2',
      status: other,
      price: { amount: 95, currency: Currency.Gbp },
      worker: otherWorker,
    }),
  ]
}

const openTask = storyTaskDetail()
const bookedTask = storyTaskDetail({
  status: TaskStatus.Awarded,
  bookingStatus: TaskBookingStatus.Booked,
  // The other quotes stay PENDING once someone is booked (BE-113).
  quotes: quotes(QuoteStatus.Accepted, QuoteStatus.Pending),
})
/** The API says the owner can reopen a cancelled task (`Task.canReopen`). */
const cancelledTask = storyTaskDetail({
  status: TaskStatus.Cancelled,
  canReopen: true,
})
/**
 * A booking that was cancelled leaves the task AWARDED with nobody booked.
 * The owner can reopen it (BE-113), unless it is suspended.
 */
const bookingCancelledTask = storyTaskDetail({
  status: TaskStatus.Awarded,
  bookingStatus: TaskBookingStatus.None,
  canReopen: true,
  quotes: quotes(QuoteStatus.Accepted, QuoteStatus.Pending),
})

function order(over: Partial<OrderItem> = {}) {
  return storyTaskOrder(over)
}

function request(kind: OrderRequestKind, by: string): Partial<OrderItem> {
  return {
    status:
      kind === OrderRequestKind.Reschedule
        ? OrderStatus.Rescheduling
        : OrderStatus.CancelRequested,
    bookedStart: FUTURE,
    bookedEnd: FUTURE_END,
    pendingRequest: {
      kind,
      requestedByUserId: by,
      requestedAt: AT,
      proposedSlots:
        kind === OrderRequestKind.Reschedule
          ? [
              {
                id: 'slot-r1',
                start: '2030-06-12T09:00:00.000Z',
                end: '2030-06-12T11:00:00.000Z',
              },
            ]
          : [],
    },
  } as Partial<OrderItem>
}

/**
 * The booking states for one party. The order is viewer-relative: what each
 * side can do with the invoice comes from the API (`storyInvoiceOrder`).
 */
function bookingOrders(viewer: 'owner' | 'worker') {
  const viewerId = viewer === 'owner' ? STORY_OWNER_ID : STORY_WORKER_ID
  const otherId = viewer === 'owner' ? STORY_WORKER_ID : STORY_OWNER_ID
  return {
    beforeStart: order({ bookedStart: FUTURE, bookedEnd: FUTURE_END }),
    ready: storyInvoiceOrder(viewer, 'none'),
    invoiceSent: storyInvoiceOrder(viewer, 'sent'),
    invoiceDisputed: storyInvoiceOrder(viewer, 'disputed'),
    rescheduleByMe: order(request(OrderRequestKind.Reschedule, viewerId)),
    rescheduleByThem: order(request(OrderRequestKind.Reschedule, otherId)),
    cancelByMe: order(request(OrderRequestKind.Cancel, viewerId)),
    cancelByThem: order(request(OrderRequestKind.Cancel, otherId)),
    completed: storyInvoiceOrder(viewer, 'paid'),
    cancelled: order({ status: OrderStatus.Cancelled, closedAt: AT }),
    // A dispute, then both agreed to cancel: the invoice and the reviews stay.
    cancelledAfterDispute: storyInvoiceOrder(viewer, 'disputed', {
      status: OrderStatus.Cancelled,
      closedAt: AT,
      canSendInvoice: false,
      canMarkInvoicePaid: false,
    }),
  }
}

const ownerOrders = bookingOrders('owner')
const workerOrders = bookingOrders('worker')

/** The task Post a task has just landed on, with no quotes yet. */
const justPostedTask = storyTaskDetail({ quotes: [] })

function view(config: Partial<TaskDetailStoryConfig>): Story {
  return { decorators: [withTaskDetailStory(config, { maxWidth: '1200px' })] }
}

/**
 * The summary's groups by heading, top to bottom (FE-638), and none of them
 * a heading over nothing.
 */
async function expectGroups(canvasElement: HTMLElement, headings: string[]) {
  await within(canvasElement).findByRole('heading', {
    level: 3,
    name: headings[0],
  })
  const groups = [
    ...canvasElement.querySelectorAll<HTMLElement>('[data-timeline-group]'),
  ]
  await expect(
    groups.map((group) => group.querySelector('h3')?.textContent),
  ).toEqual(headings)
  for (const group of groups) {
    const body = group.querySelector('[data-group]')
    await expect(body?.childElementCount ?? 0).toBeGreaterThan(0)
  }
}

/**
 * How far the booking has got (FE-682): its one large figure over the bar,
 * and the stage it is at.
 */
async function expectProgress(
  canvasElement: HTMLElement,
  figure: string | RegExp,
  stage: string,
) {
  await waitFor(() =>
    expect(canvasElement.querySelector('[data-fact=progress]')).not.toBeNull(),
  )
  const lead = within(
    canvasElement.querySelector('[data-fact=progress]') as HTMLElement,
  )
  await lead.findByText(figure)
  const bar = lead.getByRole('list', { name: 'How far the job has got' })
  await expect(bar.querySelector('[aria-current=step]')?.textContent).toBe(
    stage,
  )
  return lead
}

/** A booked time as the card's large figure: "Mon 10 Jun, 15:00–17:00". */
const BOOKED_TIME = /^\w{3} \d+ \w{3}, \d{2}:\d{2}–\d{2}:\d{2}$/

/** The pencils: the poster's, on the groups Edit task changes, while it can be edited. */
const EDIT_LINKS = /^Edit (location|task details|timing|budget)$/

/** A booked start 40 minutes from now, as on the day of the job (FE-718). */
const SOON = {
  bookedStart: new Date(Date.now() + 40 * 60_000).toISOString(),
  bookedEnd: new Date(Date.now() + 160 * 60_000).toISOString(),
}

/** The worker said so just now, with or without a time. */
function onTheWay(minutes: number | null): Partial<OrderItem> {
  return {
    canMarkOnTheWay: false,
    onTheWay: {
      at: new Date().toISOString(),
      minutes,
      dueAt: minutes
        ? new Date(Date.now() + minutes * 60_000).toISOString()
        : null,
    },
  }
}

/** "Due about 13:40." as the page writes it. */
const DUE = /due about \d{2}:\d{2}\./i

function owner(
  o: OrderItem,
  task: TaskDetailStoryConfig['task'] = bookedTask,
): Story {
  return view({ viewer: 'owner', task, order: o })
}

function worker(o: OrderItem): Story {
  return view({ viewer: 'worker', task: bookedTask, order: o })
}

/** Viewer data still loading: skeleton badge and headline over the public facts. */
export const Loading = view({ viewer: 'owner', task: undefined })

// Owner
/** Owner of an open task with no quotes: live headline and share nudge. */
export const OwnerOpenNoQuotes: Story = {
  ...view({ viewer: 'owner', task: storyTaskDetail({ quotes: [] }) }),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, ['Location', 'Task', 'When', 'Budget'])
  },
}
/**
 * Landing from Post a task: the same block plays the moment once. It settles
 * in with the emphasis curve and a tick draws, and the headline stays "Your
 * task is live - reaching workers". No second banner. The note posting left
 * is used up, so a refresh reads as usual.
 */
export const OwnerJustPosted: Story = {
  decorators: [
    withTaskDetailStory(
      { viewer: 'owner', task: justPostedTask },
      { maxWidth: '1200px' },
    ),
    (Story) => {
      markTaskPosted(postedMomentStorage(), justPostedTask.id)
      return <Story />
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', {
        name: 'Your task is live - reaching workers',
      }),
    ).toBeInTheDocument()
    await expect(
      canvas.getByText(
        'Nearby workers can see your task. Share it to get quotes faster.',
      ),
    ).toBeInTheDocument()
    await expect(
      canvas.queryByRole('heading', { name: 'Task posted' }),
    ).toBeNull()
    const block = canvasElement.querySelector(
      '[data-task-moment="posted"]',
    ) as HTMLElement
    const style = getComputedStyle(block)
    await expect(style.animationName).toBe('moment-settle')
    await expect(style.animationDuration).toBe('0.3s')
    // The emphasis curve: the one overshoot of the landing.
    await expect(style.animationTimingFunction).toBe(
      'cubic-bezier(0.2, 0, 0, 1.2)',
    )
    await expect(
      canvasElement.querySelector('[data-success-tick]'),
    ).not.toBeNull()
    await waitFor(() => expect(block).toBeVisible())
    // Used up: nothing is left for a refresh or a later visit.
    await expect(takeTaskPosted(postedMomentStorage(), justPostedTask.id)).toBe(
      false,
    )
  },
}

/** A later visit to the same task: the everyday words, no tick, nothing moves. */
export const OwnerPostedEarlier: Story = {
  ...view({ viewer: 'owner', task: storyTaskDetail({ quotes: [] }) }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', {
        name: 'Your task is live - reaching workers',
      }),
    ).toBeVisible()
    await expect(canvasElement.querySelector('[data-success-tick]')).toBeNull()
    await expect(canvasElement.querySelector('[data-task-moment]')).toBeNull()
  },
}

/**
 * The other success moments (motion group C, Ryan 22 Nov): the same block
 * plays once after a quote is sent or accepted, or a review is left. The
 * note the action left is on the task, as landing from it would find it.
 */
function afterMoment(
  moment: TaskMoment,
  config: Partial<TaskDetailStoryConfig>,
): Story['decorators'] {
  return [
    withTaskDetailStory(config, { maxWidth: '1200px' }),
    (Story) => {
      const task = config.task
      if (task) markTaskMoment(postedMomentStorage(), task.id, moment)
      return <Story />
    },
  ]
}

/** The block is playing `moment`: it settles in and its tick is there. */
async function expectMoment(canvasElement: HTMLElement, moment: TaskMoment) {
  const block = await waitFor(() => {
    const found = canvasElement.querySelector(`[data-task-moment="${moment}"]`)
    if (!found) throw new Error(`no ${moment} moment yet`)
    return found as HTMLElement
  })
  await expect(getComputedStyle(block).animationName).toBe('moment-settle')
  await expect(
    canvasElement.querySelector('[data-success-tick]'),
  ).not.toBeNull()
  await waitFor(() => expect(block).toBeVisible())
  // Used up: a refresh or a later visit reads as usual.
  await expect(window.sessionStorage.getItem('slashie:task-posted')).toBeNull()
}

/**
 * A worker lands here from sending a quote: the block already reads "Quote
 * sent", so only the settle and the tick are added. No pop-up.
 */
export const WorkerJustQuoted: Story = {
  decorators: afterMoment('quoteSent', { viewer: 'worker', task: openTask }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Quote sent' })
    await expectMoment(canvasElement, 'quoteSent')
  },
}

/**
 * The owner has just accepted a quote: the block turns to the booking
 * ("Worker booked") and plays the moment.
 */
export const OwnerJustAccepted: Story = {
  decorators: afterMoment('quoteAccepted', {
    viewer: 'owner',
    task: bookedTask,
    order: ownerOrders.beforeStart,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Worker booked' })
    await expectMoment(canvasElement, 'quoteAccepted')
  },
}

/**
 * Back from leaving a review (Ryan 22 Nov): for this first view the block
 * reads "Review sent" in place of "Job complete".
 */
export const OwnerJustReviewed: Story = {
  decorators: afterMoment('reviewSent', {
    viewer: 'owner',
    task: bookedTask,
    order: ownerOrders.completed,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Review sent' })
    await expect(canvas.queryByText('Job complete')).toBeNull()
    await expectMoment(canvasElement, 'reviewSent')
  },
}

/** Back from editing a review: the words it has always used, "Review saved". */
export const WorkerJustEditedReview: Story = {
  decorators: afterMoment('reviewSaved', {
    viewer: 'worker',
    task: bookedTask,
    order: workerOrders.completed,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Review saved' })
    await expectMoment(canvasElement, 'reviewSaved')
  },
}

/**
 * A moment only plays on the view its action ends on: a note for a sent
 * quote does nothing on the owner's page.
 */
export const MomentOnTheWrongView: Story = {
  decorators: afterMoment('quoteSent', {
    viewer: 'owner',
    task: storyTaskDetail({ quotes: [] }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', {
      name: 'Your task is live - reaching workers',
    })
    await expect(canvasElement.querySelector('[data-task-moment]')).toBeNull()
    await expect(canvasElement.querySelector('[data-success-tick]')).toBeNull()
  },
}

/**
 * Owner with pending quotes: the quotes lead the page (FE-682), so this card
 * is headed "Your task". The facts are headed groups down a left line
 * (FE-638): Location, Task, When, Budget. The poster gets a pencil on each,
 * and each opens Edit task.
 */
export const OwnerOpenQuotes: Story = {
  ...view({ viewer: 'owner', task: openTask }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { level: 2, name: 'Your task' })
    await expectGroups(canvasElement, ['Location', 'Task', 'When', 'Budget'])
    const pencils = canvas.getAllByRole('link', { name: EDIT_LINKS })
    await expect(
      pencils.map((pencil) => pencil.getAttribute('aria-label')),
    ).toEqual([
      'Edit location',
      'Edit task details',
      'Edit timing',
      'Edit budget',
    ])
    for (const pencil of pencils) {
      await expect(pencil).toHaveAttribute(
        'href',
        expect.stringMatching(new RegExp(`/tasks/${openTask.id}/edit$`)),
      )
      const box = pencil.getBoundingClientRect()
      await expect(box.width).toBeGreaterThanOrEqual(44)
      await expect(box.height).toBeGreaterThanOrEqual(44)
    }
    // The budget is a totals line: what it is for, then the amount.
    const budget = canvasElement.querySelector(
      '[data-group=budget] [data-amount-row]',
    )
    await expect(budget?.textContent).toBe('Fixed price£120')
  },
}
/**
 * Owner, booked, before the start: the booked time leads over the bar, at
 * Booked, and no Schedule group says it again. The people and price groups
 * swap in, in the order the state lists. No pencils.
 */
export const OwnerBookedBeforeStart: Story = {
  ...owner(ownerOrders.beforeStart),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, ['Your worker', 'Agreed price', 'Task'])
    await expectProgress(canvasElement, BOOKED_TIME, 'Booked')
    await expect(
      within(canvasElement).queryByRole('link', { name: EDIT_LINKS }),
    ).toBeNull()
  },
}
/**
 * The worker said they are on the way (FE-718): the heading and the line under
 * it say so, with when they are due. The second stage reads "On the way", and
 * nothing says "Starts in 40 min" next to it. Message stays the main button.
 */
export const OwnerBookedOnTheWay: Story = {
  ...owner(order({ ...SOON, ...onTheWay(20) })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Jordan Lee is on the way' })
    await canvas.findByText(DUE)
    await expectProgress(canvasElement, BOOKED_TIME, 'On the way')
    await expect(canvas.queryByText(/^Starts in/)).toBeNull()
    await expect(greenButtons(canvasElement)).toEqual(['Message'])
    await expect(
      canvas.queryByRole('button', { name: "I'm on my way" }),
    ).toBeNull()
  },
}
/** The same once the booked time has started, from a worker who gave no time. */
export const OwnerBookedReadyOnTheWay: Story = {
  ...owner({ ...ownerOrders.ready, ...onTheWay(null) }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Jordan Lee is on the way' })
    await canvas.findByText(
      'It may be more than 30 minutes. When the work is done, Jordan Lee sends you an invoice and you pay them directly.',
    )
    await expectProgress(canvasElement, BOOKED_TIME, 'On the way')
    await canvas.findByRole('button', { name: 'Ask to cancel booking' })
  },
}
/**
 * Owner, booked time has started: nothing to do until the worker sends their
 * invoice. Message is the main button; Ask to cancel and Report are in Help
 * & actions (how a job that did not happen is closed).
 */
export const OwnerBookedReady: Story = {
  ...owner(ownerOrders.ready),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Job time has started' })
    await canvas.findByText(
      'When the work is done, Jordan Lee sends you an invoice here. You pay them directly.',
    )
    await expectProgress(canvasElement, BOOKED_TIME, 'Job day')
    await canvas.findByRole('button', { name: 'Ask to cancel booking' })
    await expect(canvas.queryByText('Slide to mark Done')).toBeNull()
    await expect(canvas.queryByRole('button', { name: /invoice/i })).toBeNull()
  },
}
/**
 * The worker sent their invoice: the total, how to pay and the note lead the
 * card, with the agreed price under it to compare. The customer pays the
 * worker directly; the one thing they can do here is dispute it.
 */
export const OwnerBookedInvoiceSent: Story = {
  ...owner(ownerOrders.invoiceSent),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', {
      name: 'Jordan Lee sent you an invoice',
    })
    await expectGroups(canvasElement, [
      'Invoice',
      'Agreed price',
      'Your worker',
      'Schedule',
      'Task',
    ])
    // The total leads, over the bar, and the invoice below does not repeat it.
    const lead = await expectProgress(canvasElement, '£110', 'Invoice sent')
    await lead.findByText(/^Invoice sent \d/)
    const invoice = within(
      canvasElement.querySelector('[data-fact=invoice]') as HTMLElement,
    )
    await expect(invoice.queryByText('£110')).toBeNull()
    await invoice.findByText('Cash')
    await invoice.findByText('Bank transfer')
    await invoice.findByText(
      'A payment request from Jordan Lee. Slashie does not take or hold payment. Not a VAT invoice.',
    )
    // The customer disputes; only the worker marks it paid or changes it.
    await invoice.findByRole('button', { name: 'Dispute invoice' })
    await expect(
      invoice.queryByRole('button', { name: 'Mark as paid' }),
    ).toBeNull()
    await userEvent.click(
      invoice.getByRole('button', { name: 'Dispute invoice' }),
    )
    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
      { name: 'Dispute this invoice?' },
    )
    // A reason is required before it can be sent.
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Dispute invoice' }),
    )
    await within(dialog).findByText('Say what is wrong.')
  },
}
/**
 * The customer disputed the invoice: it shows Disputed with their reason,
 * reviews are open (Review is the main button) and the booking stays open.
 */
export const OwnerBookedInvoiceDisputed: Story = {
  ...owner(ownerOrders.invoiceDisputed),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'You disputed the invoice' })
    await expectGroups(canvasElement, [
      'Invoice',
      'Agreed price',
      'Your worker',
      'Schedule',
      'Reviews',
      'Task',
    ])
    // A dispute does not move the bar: the badge by the total says it, once.
    const lead = await expectProgress(canvasElement, '£110', 'Invoice sent')
    await lead.findByText('Disputed')
    await expect(canvas.getAllByText('Disputed')).toHaveLength(1)
    await canvas.findByText('Your reason')
    await canvas.findByRole('link', { name: /Review/ })
    // Already disputed: nothing more to do with the invoice.
    await expect(
      canvas.queryByRole('button', { name: 'Dispute invoice' }),
    ).toBeNull()
  },
}
/** Owner asked to move the booking and waits for the worker. */
export const OwnerBookedRescheduleByMe = owner(ownerOrders.rescheduleByMe)
/** Worker wants to move the booking: pick one of their times, or propose others. */
/** A pending request stays under the headline, above the line of groups. */
export const OwnerBookedRescheduleByThem: Story = {
  ...owner(ownerOrders.rescheduleByThem),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, ['Your worker', 'Agreed price', 'Task'])
    // The time that still stands leads, under the request to move it.
    await expectProgress(canvasElement, BOOKED_TIME, 'Booked')
    const request = await within(canvasElement).findByRole('button', {
      name: 'Use this time',
    })
    const line = canvasElement.querySelector('[data-timeline]') as HTMLElement
    await expect(line.contains(request)).toBe(false)
    await expect(
      request.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  },
}
/** Owner asked to cancel and waits for the worker. */
export const OwnerBookedCancelByMe = owner(ownerOrders.cancelByMe)
/** Worker asked to cancel: accept or keep the booking. */
export const OwnerBookedCancelByThem = owner(ownerOrders.cancelByThem)
/** Finished job, owner side: the record, reviews and receipt. */
/** A closed booking: its record and the reviews are groups too. */
export const OwnerCompleted: Story = {
  ...owner(ownerOrders.completed),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, [
      'Timeline',
      'Invoice',
      'Your worker',
      'Agreed price',
      'Schedule',
      'Reviews',
      'Task',
    ])
    // The paid invoice is the record of what was paid for.
    const lead = await expectProgress(canvasElement, '£110', 'Paid')
    await lead.findByText(/^Marked paid \d/)
    // The record is plain rows: the card's line is the only rail.
    const steps = canvasElement.querySelectorAll('[data-group=record] li')
    await expect(steps).toHaveLength(3)
  },
}
/**
 * A cancel request was accepted: booking cancelled. The API says the owner
 * can reopen the task (BE-113), so Reopen task is the main button, the
 * sub-line points at it, and Repost stays in Help & actions.
 */
export const OwnerBookingCancelled: Story = {
  ...owner(ownerOrders.cancelled, bookingCancelledTask),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Booking cancelled' })
    // It went no further: there is no bar.
    await expect(canvasElement.querySelector('[data-fact=progress]')).toBeNull()
    await canvas.findByText(/Reopen the task to take quotes again\.$/)
    await expect(canvas.queryByText(/Post the task again/)).toBeNull()
    await canvas.findByRole('button', { name: 'Reopen task' })
    await canvas.findByRole('link', { name: 'Repost this task' })
  },
}
/**
 * The same, with the task suspended: nothing to reopen, so Repost is the main
 * button and the sub-line is the Post it again one.
 */
export const OwnerBookingCancelledRepost: Story = {
  ...owner(
    ownerOrders.cancelled,
    storyTaskDetail({
      ...bookingCancelledTask,
      canReopen: false,
      suspension: { bySlashie: true, posterSuspended: false },
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Booking cancelled' })
    await canvas.findByText(/Post the task again if you still need help\.$/)
    await expect(canvas.queryByText(/Reopen the task to take/)).toBeNull()
    const repost = await canvas.findAllByRole('link', {
      name: 'Repost this task',
    })
    await expect(repost.length).toBeGreaterThan(0)
    await expect(
      canvas.queryByRole('button', { name: 'Reopen task' }),
    ).toBeNull()
  },
}
/**
 * Cancelled after the customer disputed the invoice: the invoice that was
 * sent and the reviews stay, with a way to leave one (the main button is
 * Reopen task).
 */
export const OwnerBookingCancelledAfterDispute: Story = {
  ...owner(ownerOrders.cancelledAfterDispute, bookingCancelledTask),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Booking cancelled' })
    await expectGroups(canvasElement, [
      'Timeline',
      'Invoice',
      'Your worker',
      'Agreed price',
      'Reviews',
    ])
    await expect(
      canvas.queryByRole('button', { name: 'Dispute invoice' }),
    ).toBeNull()
  },
}
/** The owner cancelled the task: Reopen task (it asks first). */
export const OwnerCancelled: Story = {
  ...view({ viewer: 'owner', task: cancelledTask }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Reopen task' }),
    )
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'Reopen this task?',
    })
  },
}

// Booked worker
/** Booked worker before the start: coordinate, reschedule or cancel. */
export const WorkerBookedBeforeStart = worker(workerOrders.beforeStart)
/**
 * On the day (FE-718): "I'm on my way" is the main button, and the address
 * comes first. It asks how far away they are; "Not now" sends nothing.
 */
export const WorkerBookedSetOff: Story = {
  ...worker(order({ ...SOON, canMarkOnTheWay: true })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'You are booked for this job' })
    await canvas.findByText(
      'Tell Alex Chen when you set off. Send your invoice when the work is done.',
    )
    await expectGroups(canvasElement, [
      'Location',
      'Your customer',
      'Agreed price',
      'Task',
    ])
    await expect(greenButtons(canvasElement)).toEqual(["I'm on my way"])
    await userEvent.click(canvas.getByRole('button', { name: "I'm on my way" }))
    const body = within(canvasElement.ownerDocument.body)
    const dialog = within(
      await body.findByRole('dialog', { name: 'How far away are you?' }),
    )
    await dialog.findByText('Alex Chen gets a message as soon as you choose.')
    await expect(
      dialog
        .getAllByRole('button')
        .map((button) => button.textContent)
        .filter(Boolean),
    ).toEqual([
      'About 10 minutes',
      'About 20 minutes',
      'About 30 minutes',
      'Longer, or not sure',
      'Not now',
    ])
    await userEvent.click(dialog.getByRole('button', { name: 'Not now' }))
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await canvas.findByRole('button', { name: "I'm on my way" })
  },
}
/** Said: what the customer was told, and Message is the main button again. */
export const WorkerBookedOnTheWay: Story = {
  ...worker(order({ ...SOON, ...onTheWay(20) })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: "You're on the way" })
    await canvas.findByText(DUE)
    await expectGroups(canvasElement, [
      'Location',
      'Your customer',
      'Agreed price',
      'Task',
    ])
    await expectProgress(canvasElement, BOOKED_TIME, 'On the way')
    await expect(canvas.queryByText(/^Starts in/)).toBeNull()
    await expect(greenButtons(canvasElement)).toEqual(['Message'])
  },
}
/** Said without a time. */
export const WorkerBookedOnTheWayNoTime: Story = {
  ...worker(order({ ...SOON, ...onTheWay(null) })),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText(
      'You told Alex Chen it may be more than 30 minutes. Send your invoice when the work is done.',
    )
  },
}
/**
 * Booked worker, time has started: Send invoice is the main button. It opens
 * the invoice, filled in from the booking: the agreed price as the total and
 * their saved payment methods.
 */
export const WorkerBookedReady: Story = {
  ...worker(workerOrders.ready),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, [
      'Location',
      'Your customer',
      'Agreed price',
      'Task',
    ])
    await expectProgress(canvasElement, BOOKED_TIME, 'Job day')
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Send invoice' }),
    )
    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
      { name: 'Send invoice' },
    )
    await expect(
      within(dialog).getByRole('textbox', { name: /Total/ }),
    ).toHaveValue('85')
    await within(dialog).findByText(
      'A payment request from Jordan Lee. Slashie does not take or hold payment. Not a VAT invoice.',
    )
  },
}
/**
 * Running late (FE-718): from the booked time Send invoice is the green button,
 * and "I'm on my way" is the first row of Help & actions while it can be said.
 */
export const WorkerBookedReadySetOff: Story = {
  ...worker({ ...workerOrders.ready, canMarkOnTheWay: true }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Job time has started' })
    const row = await canvas.findByRole('button', { name: "I'm on my way" })
    await expect(greenButtons(canvasElement)).toEqual(['Send invoice'])
    const cancel = canvas.getByRole('button', { name: 'Ask to cancel booking' })
    await expect(
      row.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    await userEvent.click(row)
    await within(canvasElement.ownerDocument.body).findByRole('dialog', {
      name: 'How far away are you?',
    })
  },
}
/**
 * Invoice sent: Mark as paid is the main button, and the invoice carries Mark
 * as paid and Change invoice, outlined: one green button (FE-684). Marking it
 * paid asks first: it completes the job for good.
 */
export const WorkerBookedInvoiceSent: Story = {
  ...worker(workerOrders.invoiceSent),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Invoice sent' })
    await expectGroups(canvasElement, [
      'Invoice',
      'Agreed price',
      'Your customer',
      'Schedule',
      'Task',
    ])
    const invoice = within(
      canvasElement.querySelector('[data-fact=invoice]') as HTMLElement,
    )
    await invoice.findByRole('button', { name: 'Change invoice' })
    await expect(
      invoice.queryByRole('button', { name: 'Dispute invoice' }),
    ).toBeNull()
    const body = canvasElement.ownerDocument.body
    await expect(greenButtons(body)).toEqual(['Mark as paid'])
    await userEvent.click(invoice.getByRole('button', { name: 'Mark as paid' }))
    await within(body).findByRole('dialog', {
      name: 'Mark this invoice as paid?',
    })
  },
}
/** The same on a phone: the green one is held at the bottom of the screen. */
export const WorkerBookedInvoiceSentPhone: Story = {
  ...worker(workerOrders.invoiceSent),
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: 'Change invoice' })
    const body = canvasElement.ownerDocument.body
    await expect(greenButtons(body)).toEqual(['Mark as paid'])
    await expect(greenButtons(canvasElement)).toEqual([])
  },
}
/**
 * The customer disputed the invoice: their reason shows, Send corrected
 * invoice is the main action, Mark as paid stays, and reviews are open with a
 * way to leave one.
 */
export const WorkerBookedInvoiceDisputed: Story = {
  ...worker(workerOrders.invoiceDisputed),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', {
      name: 'Alex Chen disputed your invoice',
    })
    await canvas.findByText("Alex Chen's reason")
    const invoice = within(
      canvasElement.querySelector('[data-fact=invoice]') as HTMLElement,
    )
    const buttons = invoice.getAllByRole('button').map((b) => b.textContent)
    await expect(buttons).toEqual(['Send corrected invoice', 'Mark as paid'])
    await expect(greenButtons(canvasElement.ownerDocument.body)).toEqual([
      'Send corrected invoice',
    ])
  },
}
/** Booked worker asked to move the booking and waits. */
export const WorkerBookedRescheduleByMe = worker(workerOrders.rescheduleByMe)
/** Owner wants to move the booking: pick a time or keep it. */
export const WorkerBookedRescheduleByThem = worker(
  workerOrders.rescheduleByThem,
)
/** Booked worker asked to cancel and waits for the owner. */
export const WorkerBookedCancelByMe = worker(workerOrders.cancelByMe)
/** Owner asked to cancel: accept or keep the booking. */
export const WorkerBookedCancelByThem = worker(workerOrders.cancelByThem)
/** Finished job, worker side: the record, reviews and receipt. */
export const WorkerCompleted = worker(workerOrders.completed)
/** A cancel request was accepted: booking cancelled, browse other tasks. */
export const WorkerBookingCancelled = worker(workerOrders.cancelled)

// Worker not on the booking
/** Worker who has not quoted on an open task: send a quote. */
export const WorkerOpenNotQuoted: Story = {
  ...view({
    viewer: 'worker',
    task: storyTaskDetail({ quotes: quotes(null, QuoteStatus.Pending) }),
  }),
  play: async ({ canvasElement }) => {
    // Posted by is a group of its own, after Task. Nobody but the poster edits.
    await expectGroups(canvasElement, [
      'Location',
      'Task',
      'Posted by',
      'When',
      'Budget',
    ])
    await expect(
      within(canvasElement).queryByRole('link', { name: EDIT_LINKS }),
    ).toBeNull()
  },
}
/** Worker whose quote is pending: their price against the budget, where Budget was. */
export const WorkerOpenQuoted: Story = {
  ...view({ viewer: 'worker', task: openTask }),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, [
      'Location',
      'Task',
      'Posted by',
      'When',
      'Your quote',
    ])
    const rows = [
      ...canvasElement.querySelectorAll('[data-group=quote] [data-amount-row]'),
    ].map((row) => row.textContent)
    await expect(rows).toEqual([
      'Client budget£120Fixed price · Cash',
      'Your asking price£85£35 under budget',
    ])
  },
}
/**
 * Worker whose quote closed (the booking ended and the task is open again,
 * BE-113): it says so, and they can send a new one.
 */
export const WorkerOpenClosed: Story = {
  ...view({
    viewer: 'worker',
    task: storyTaskDetail({
      quotes: quotes(QuoteStatus.Closed, QuoteStatus.Pending),
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Quote closed' })
    await canvas.findByText('Your booking ended. You can send a new quote.')
    await canvas.findByRole('link', { name: 'Send quote' })
  },
}
/**
 * Worker whose quote stayed pending while someone else is booked (BE-113):
 * "Booked by someone else", status only, with their own quote under it and
 * Browse other tasks.
 */
export const WorkerBookedByOther: Story = {
  ...view({
    viewer: 'worker',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.Booked,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Booked by someone else' })
    await canvas.findByText('Browse other tasks nearby.')
    await canvas.findByRole('link', { name: 'Browse other tasks' })
    await expect(canvas.queryByRole('link', { name: 'Edit quote' })).toBeNull()
  },
}
/**
 * Worker whose quote stayed pending after the booking was cancelled and the
 * owner hasn't reopened the task (BE-116): "Booking cancelled", that the owner
 * may reopen it and their quote still counts, and Browse other tasks.
 */
export const WorkerOtherBookingEnded: Story = {
  ...view({
    viewer: 'worker',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.None,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Booking cancelled' })
    await canvas.findByText(
      'The owner may reopen this task. Your quote still counts.',
    )
    await canvas.findByRole('link', { name: 'Browse other tasks' })
    await expect(canvas.queryByRole('link', { name: 'Edit quote' })).toBeNull()
  },
}
/**
 * Worker whose quote stayed pending after someone else's job was completed
 * (BE-113): "Task completed", with Browse other tasks.
 */
export const WorkerCompletedByOther: Story = {
  ...view({
    viewer: 'worker',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.Completed,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Task completed' })
    await canvas.findByRole('link', { name: 'Browse other tasks' })
  },
}

// Everyone else
/** Signed in without a worker profile: become a worker to quote. */
export const CustomerOpen = view({ viewer: 'nonWorker', task: openTask })
/**
 * Signed out on an open task: sign in as a worker to quote. The headline
 * gives the amount, so the money group is Payment.
 */
export const GuestOpen: Story = {
  ...view({ viewer: 'visitor', task: openTask }),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, [
      'Location',
      'Task',
      'Posted by',
      'When',
      'Payment',
    ])
  },
}
/** Anyone not on the booking, task booked (BE-113): read-only, never who. */
export const VisitorAwarded: Story = {
  ...view({ viewer: 'visitor', task: bookedTask }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Worker booked' })
    await expect(canvas.queryByRole('link', { name: /quote/i })).toBeNull()
  },
}
/** Anyone not on the booking, job complete (BE-113): read-only. */
export const VisitorCompleted: Story = {
  ...view({
    viewer: 'visitor',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.Completed,
      quotes: [],
    }),
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Task completed' })
    await canvas.findByText('This task is no longer taking quotes.')
  },
}
/** Anyone except the owner, task cancelled: no longer active. */
export const VisitorCancelled = view({
  viewer: 'visitor',
  task: cancelledTask,
})

// Frozen by a suspension (BE-108): the summary reads the same, without the
// actions the API would refuse or the lapse note.

const workerSuspended = {
  role: OrderPartyRole.Worker,
  name: 'Jordan Lee',
  canReopen: true,
}
const customerSuspended = {
  role: OrderPartyRole.Customer,
  name: 'Alex Chen',
  canReopen: false,
}

/** An invoice to pay, then the worker was suspended: it shows, with no Dispute. */
export const OwnerFrozenInvoiceSent: Story = {
  ...owner({
    ...ownerOrders.invoiceSent,
    counterpartySuspension: workerSuspended,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', {
      name: 'Jordan Lee sent you an invoice',
    })
    await canvas.findByText('£110')
    await expect(
      canvas.queryByRole('button', { name: 'Dispute invoice' }),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: 'Ask to cancel booking' }),
    ).toBeNull()
  },
}

/** Time has started and the customer is suspended: no Send invoice. */
export const WorkerFrozenReady: Story = {
  ...worker({
    ...workerOrders.ready,
    counterpartySuspension: customerSuspended,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Job time has started' })
    await expect(
      canvas.queryByRole('button', { name: 'Send invoice' }),
    ).toBeNull()
  },
}

/** On the day with the customer suspended (FE-718): no "I'm on my way" anywhere. */
export const WorkerFrozenSetOff: Story = {
  ...worker(
    order({
      ...SOON,
      canMarkOnTheWay: true,
      counterpartySuspension: customerSuspended,
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'You are booked for this job' })
    await canvas.findByRole('link', { name: /Message/ })
    await expect(
      canvas.queryByRole('button', { name: "I'm on my way" }),
    ).toBeNull()
  },
}

/** The worker asked to cancel, then was suspended: no answer buttons, no lapse note. */
export const OwnerFrozenCancelByThem: Story = {
  ...owner({
    ...ownerOrders.cancelByThem,
    counterpartySuspension: workerSuspended,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Jordan Lee asked to cancel' })
    await expect(
      canvas.queryByRole('button', { name: 'Accept cancellation' }),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: 'Keep booking' }),
    ).toBeNull()
    await expect(canvas.queryByText(/the request lapses/)).toBeNull()
  },
}

/** Booked before the start, worker suspended: Message stays; no Reschedule or Cancel booking. */
export const OwnerFrozenBeforeStart: Story = {
  ...owner({
    ...ownerOrders.beforeStart,
    counterpartySuspension: workerSuspended,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Worker booked' })
    await canvas.findByRole('link', { name: /Message/ })
    await expect(
      canvas.queryByRole('button', { name: 'Reschedule' }),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: 'Cancel booking' }),
    ).toBeNull()
  },
}
