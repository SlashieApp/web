import { Box, Grid, Stack } from '@chakra-ui/react'
import {
  Currency,
  OrderCloseKind,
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

import type { OrderItem } from '@/utils/orderHelpers'

import { withTaskDetailStory } from '../../helpers/taskDetailStoryDecorator'
import {
  STORY_OWNER_ID,
  STORY_WORKER_ID,
  type TaskDetailStoryConfig,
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
const AUTO_DONE = '2026-10-22T10:00:00.000Z'
const done = { kind: OrderCloseKind.Done, at: AT }
const failed = { kind: OrderCloseKind.Failed, at: AT }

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

/** The booking states, the same for both parties (the order is viewer-relative). */
function bookingOrders(viewerId: string, otherId: string) {
  return {
    beforeStart: order({ bookedStart: FUTURE, bookedEnd: FUTURE_END }),
    ready: order(),
    iMarkedDone: order({ myCloseAction: done, autoDoneAt: AUTO_DONE }),
    theyMarkedDone: order({
      counterpartyCloseAction: done,
      autoDoneAt: AUTO_DONE,
    }),
    iMarkedFailed: order({ myCloseAction: failed }),
    theyMarkedFailed: order({ counterpartyCloseAction: failed }),
    rescheduleByMe: order(request(OrderRequestKind.Reschedule, viewerId)),
    rescheduleByThem: order(request(OrderRequestKind.Reschedule, otherId)),
    cancelByMe: order(request(OrderRequestKind.Cancel, viewerId)),
    cancelByThem: order(request(OrderRequestKind.Cancel, otherId)),
    conflictDone: order({
      status: OrderStatus.Conflict,
      myCloseAction: done,
      counterpartyCloseAction: failed,
    }),
    conflictFailed: order({
      status: OrderStatus.Conflict,
      myCloseAction: failed,
      counterpartyCloseAction: done,
    }),
    completed: order({
      status: OrderStatus.Completed,
      myCloseAction: done,
      counterpartyCloseAction: done,
      closedAt: AT,
    }),
    cancelled: order({ status: OrderStatus.Cancelled, closedAt: AT }),
    failed: order({
      status: OrderStatus.Cancelled,
      myCloseAction: failed,
      counterpartyCloseAction: failed,
      closedAt: AT,
    }),
  }
}

const ownerOrders = bookingOrders(STORY_OWNER_ID, STORY_WORKER_ID)
const workerOrders = bookingOrders(STORY_WORKER_ID, STORY_OWNER_ID)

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

/** The pencils: the poster's, on the groups Edit task changes, while it can be edited. */
const EDIT_LINKS = /^Edit (location|task details|timing|budget)$/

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

/** Owner with pending quotes: compare and accept. */
/**
 * The facts are headed groups down a left line (FE-638): Location, Task,
 * When, Budget. The poster gets a pencil on each, and each opens Edit task.
 */
export const OwnerOpenQuotes: Story = {
  ...view({ viewer: 'owner', task: openTask }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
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
/** Owner, booked, before the start: coordinate, reschedule or cancel. */
/** Booked: the people and price groups swap in, in the order the state lists. No pencils. */
export const OwnerBookedBeforeStart: Story = {
  ...owner(ownerOrders.beforeStart),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, [
      'Schedule',
      'Your worker',
      'Agreed price',
      'Task',
    ])
    await expect(
      within(canvasElement).queryByRole('link', { name: EDIT_LINKS }),
    ).toBeNull()
  },
}
/** Owner, booked time has started: mark it Done or report a problem. */
export const OwnerBookedReady = owner(ownerOrders.ready)
/** Owner marked it Done and waits for the worker. */
export const OwnerBookedIMarkedDone = owner(ownerOrders.iMarkedDone)
/** Worker marked it Done: the owner marks it Done too. */
export const OwnerBookedTheyMarkedDone = owner(ownerOrders.theyMarkedDone)
/** Owner marked it Failed and waits for the worker. */
export const OwnerBookedIMarkedFailed = owner(ownerOrders.iMarkedFailed)
/** Worker marked it Failed: the owner can still mark it Done. */
export const OwnerBookedTheyMarkedFailed = owner(ownerOrders.theyMarkedFailed)
/** Owner asked to move the booking and waits for the worker. */
export const OwnerBookedRescheduleByMe = owner(ownerOrders.rescheduleByMe)
/** Worker wants to move the booking: pick one of their times, or propose others. */
/** A pending request stays under the headline, above the line of groups. */
export const OwnerBookedRescheduleByThem: Story = {
  ...owner(ownerOrders.rescheduleByThem),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, [
      'Schedule',
      'Your worker',
      'Agreed price',
      'Task',
    ])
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
/** Conflict: the owner marked Done, the worker marked Failed. */
export const OwnerConflictIMarkedDone = owner(ownerOrders.conflictDone)
/** Conflict: the owner marked Failed, the worker marked Done. */
export const OwnerConflictIMarkedFailed = owner(ownerOrders.conflictFailed)
/** Finished job, owner side: the record, reviews and receipt. */
/** A closed booking: its record and the reviews are groups too. */
export const OwnerCompleted: Story = {
  ...owner(ownerOrders.completed),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, [
      'Timeline',
      'Your worker',
      'Agreed price',
      'Schedule',
      'Reviews',
      'Task',
    ])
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
 * Both sides marked Failed: the booking did not go ahead. The API says the
 * owner can reopen the task (BE-113), so Reopen task is the main button, the
 * sub-line points at it, and Repost stays in Help & actions.
 */
export const OwnerBookingFailed: Story = {
  ...owner(ownerOrders.failed, bookingCancelledTask),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: "Booking didn't go ahead" })
    await canvas.findByText(
      'You and Jordan Lee both marked it Failed. Reopen the task to take quotes again.',
    )
    await expect(canvas.queryByText(/Post the task again/)).toBeNull()
    await canvas.findByRole('button', { name: 'Reopen task' })
    await canvas.findByRole('link', { name: 'Repost this task' })
  },
}
/**
 * The same, with the task suspended: nothing to reopen, so Repost is the main
 * button and the sub-line is the Post it again one.
 */
export const OwnerBookingFailedRepost: Story = {
  ...owner(
    ownerOrders.failed,
    storyTaskDetail({
      ...bookingCancelledTask,
      canReopen: false,
      suspension: { bySlashie: true, posterSuspended: false },
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: "Booking didn't go ahead" })
    await canvas.findByText(
      'You and Jordan Lee both marked it Failed. Post the task again if you still need help.',
    )
    await expect(canvas.queryByText(/Reopen the task to take/)).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: 'Reopen task' }),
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
/** Booked worker, time has started: mark it Done or report a problem. */
export const WorkerBookedReady: Story = {
  ...worker(workerOrders.ready),
  play: async ({ canvasElement }) => {
    await expectGroups(canvasElement, [
      'Location',
      'Your customer',
      'Agreed price',
      'Schedule',
      'Task',
    ])
  },
}
/** Booked worker marked it Done and waits for the owner. */
export const WorkerBookedIMarkedDone = worker(workerOrders.iMarkedDone)
/** Owner marked it Done: the worker marks it Done too. */
export const WorkerBookedTheyMarkedDone = worker(workerOrders.theyMarkedDone)
/** Booked worker marked it Failed and waits for the owner. */
export const WorkerBookedIMarkedFailed = worker(workerOrders.iMarkedFailed)
/** Owner marked it Failed: the worker can still mark it Done. */
export const WorkerBookedTheyMarkedFailed = worker(
  workerOrders.theyMarkedFailed,
)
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
/** Conflict: the worker marked Done, the owner marked Failed. */
export const WorkerConflictIMarkedDone = worker(workerOrders.conflictDone)
/** Conflict: the worker marked Failed, the owner marked Done. */
export const WorkerConflictIMarkedFailed = worker(workerOrders.conflictFailed)
/** Finished job, worker side: the record, reviews and receipt. */
export const WorkerCompleted = worker(workerOrders.completed)
/** A cancel request was accepted: booking cancelled, browse other tasks. */
export const WorkerBookingCancelled = worker(workerOrders.cancelled)
/** Both sides marked Failed: the booking did not go ahead. */
export const WorkerBookingFailed = worker(workerOrders.failed)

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
// actions the API would refuse, the auto-Done date or the lapse note.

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

/** Owner marked it Done, worker suspended: no auto-Done date, no switch to Failed. */
export const OwnerFrozenIMarkedDone: Story = {
  ...owner({
    ...ownerOrders.iMarkedDone,
    counterpartySuspension: workerSuspended,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Waiting for Jordan Lee.')
    await expect(canvas.queryByText(/completes automatically/)).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: 'Something went wrong?' }),
    ).toBeNull()
  },
}

/** The owner marked it Done, the worker's customer suspended: no slide, no date. */
export const WorkerFrozenTheyMarkedDone: Story = {
  ...worker({
    ...workerOrders.theyMarkedDone,
    counterpartySuspension: customerSuspended,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(
      'You can mark it Done too once the booking is no longer on hold.',
    )
    await expect(canvas.queryByText(/completes automatically/)).toBeNull()
    await expect(canvas.queryByText('Slide to mark Done')).toBeNull()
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
