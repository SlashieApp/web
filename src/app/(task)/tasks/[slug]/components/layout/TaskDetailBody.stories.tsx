import { Box } from '@chakra-ui/react'
import {
  Currency,
  OrderCloseKind,
  OrderPartyRole,
  OrderStatus,
  QuoteStatus,
  TaskBookingStatus,
  TaskStatus,
} from '@codegen/schema'
import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { getRouter } from '@storybook/nextjs-vite/navigation.mock'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { expectTaskDetailOnLines } from '@/app/(task)/helpers/taskPageRules.testing'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { openPopover } from '@/ui/Dropdown/menuSpacing.testing'
import {
  expectWindowWidth,
  viewportAt,
} from '@/ui/PageContainer/pageLines.testing'
import { expectCentredCardBox } from '@/ui/StatusCard/statusCard.testing'
import { AppToastHost, appToaster } from '@/utils/appToast'
import {
  clearPlaces,
  isGoingBack,
  markBack,
  readPlace,
  savePlace,
} from '@/utils/usePlaceMemory'
import { HEADER_BAR_H } from '@ui'

import { TaskDetailProvider } from '../../context/TaskDetailProvider'
import { withTaskDetailStory } from '../../helpers/taskDetailStoryDecorator'
import { withTaskDetailPending } from '../../helpers/taskDetailStoryExtras'
import {
  STORY_TASK_ID,
  type TaskDetailStoryConfig,
  storyInvoiceOrder,
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from '../../helpers/taskDetailStoryFixtures'
import {
  expectAtTheQuotes,
  expectQuotesLead,
} from '../quotes/quotesLead.testing'
import { TaskDetailBody } from './TaskDetailBody'

/**
 * The task page as one screen: error, not found, loading, or the responsive
 * view for the viewer. Stories run on the real provider; each viewer story is
 * one view from `views/README.md` (the Task summary stories cover them all).
 */
const meta = {
  title: 'Task detail/Page',
  component: TaskDetailBody,
  parameters: { layout: 'fullscreen' },
  args: { taskId: STORY_TASK_ID },
} satisfies Meta<typeof TaskDetailBody>

export default meta
type Story = StoryObj<typeof meta>

const desktop = { globals: { viewport: { value: 'desktop' } } } as const
const phone = { globals: { viewport: { value: 'mobile1' } } } as const

const otherWorker = {
  id: 'worker-detail-2',
  profile: { name: 'Sam Taylor', avatarUrl: null },
  worker: { id: 'worker-profile-2', isVerified: false, title: null },
}

const competitorQuote = storyTaskQuote({
  id: 'quote-detail-2',
  workerUserId: 'worker-detail-2',
  price: { amount: 95, currency: Currency.Gbp },
  worker: otherWorker,
})

const openTask = storyTaskDetail()
const bookedTask = storyTaskDetail({
  status: TaskStatus.Awarded,
  bookingStatus: TaskBookingStatus.Booked,
  quotes: [
    storyTaskQuote({ status: QuoteStatus.Accepted }),
    // The other quotes stay PENDING once someone is booked (BE-113).
    competitorQuote,
  ],
})

/** One viewer, one task, optionally a booking. */
function page(config: Partial<TaskDetailStoryConfig>): Story {
  return { decorators: [withTaskDetailStory(config, { maxWidth: '100%' })] }
}

/** The same page in Traditional Chinese. */
function pageInChinese(config: Partial<TaskDetailStoryConfig>): Story {
  return {
    parameters: {
      nextjs: { navigation: { pathname: '/zh-hk/tasks/task-1' } },
    },
    decorators: [
      withTaskDetailStory(config, { maxWidth: '100%' }),
      (Story) => (
        <LocaleProvider>
          <Story />
        </LocaleProvider>
      ),
    ],
  }
}

const TITLE = openTask.title

/** The title is on screen once the page has loaded. */
async function expectTitle(canvasElement: HTMLElement, title: string) {
  await within(canvasElement).findByRole(
    'heading',
    { level: 1, name: title },
    { timeout: 4000 },
  )
}

/** The summary headline names the view this viewer sees. */
async function expectView(
  canvasElement: HTMLElement,
  headline: string | RegExp,
) {
  await within(canvasElement).findByRole(
    'heading',
    { level: 2, name: headline },
    { timeout: 4000 },
  )
}

// ----------------------------------------------------------- data flow

/** Direct load: skeleton title, summary and photos while the task loads. */
export const Loading: Story = {
  ...desktop,
  decorators: [withTaskDetailPending('loading')],
}

/** Opened from a search card: title, price, place and photo paint at once. */
export const LoadingFromSearchCard: Story = {
  ...desktop,
  decorators: [withTaskDetailPending('listingSeed')],
  play: async ({ canvasElement }) => {
    await expectTitle(canvasElement, TITLE)
  },
}

/**
 * The task request failed: the shared status card (R6) with Try again and
 * Search tasks, centred in the container at the one card width.
 */
export const LoadError: Story = {
  ...viewportAt(1366),
  decorators: [withTaskDetailPending('error')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const card = await canvas.findByRole('alert', {
      name: 'Couldn’t load this task',
    })
    await canvas.findByRole('button', { name: 'Try again' })
    expectWindowWidth(canvasElement, 1366)
    expectCentredCardBox(canvasElement, card, 'load error', { alert: true })
  },
}

/** The error card on a phone: the card fills the container. */
export const LoadErrorPhone: Story = {
  ...viewportAt(390),
  decorators: [withTaskDetailPending('error')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const card = await canvas.findByRole('alert', {
      name: 'Couldn’t load this task',
    })
    await canvas.findByRole('button', { name: 'Try again' })
    expectWindowWidth(canvasElement, 390)
    expectCentredCardBox(canvasElement, card, 'load error', { alert: true })
  },
}

/** Try again asks for what failed: the card goes, and the page loads. */
async function expectTryAgainLoads(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const card = await canvas.findByRole('alert', {
    name: 'Couldn’t load this task',
  })
  await expect(canvas.queryByText('Task not found')).toBeNull()
  await userEvent.click(canvas.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(card).not.toBeInTheDocument())
}

/**
 * The task came, and the viewer's part of it did not (FE-746): what they can do
 * here is unknown, so the page says so instead of loading for ever.
 */
export const ViewerLoadError: Story = {
  ...desktop,
  decorators: [withTaskDetailPending('viewerError')],
  play: ({ canvasElement }) => expectTryAgainLoads(canvasElement),
}

/**
 * Someone signed in whose account did not load (FE-746): the same card, and
 * never the page a stranger would get.
 */
export const AccountLoadError: Story = {
  ...desktop,
  decorators: [withTaskDetailPending('accountError')],
  play: ({ canvasElement }) => expectTryAgainLoads(canvasElement),
}

/**
 * No such task (or no access): the "Task not found" status card (R6), centred
 * in the container at the one card width.
 */
export const NotFound: Story = {
  ...viewportAt(1366),
  ...page({ viewer: 'visitor', task: undefined }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Task not found')
    expectWindowWidth(canvasElement, 1366)
    expectCentredCardBox(
      canvasElement,
      canvas.getByRole('region', { name: 'Task not found' }),
      'not found',
    )
  },
}

// ------------------------------------------------ layout rules (FE-493)

/**
 * R2 and R4 on a real window of each width: Back and the title start on the
 * logo line, the header row ends on the menu line, and the body fills the
 * container. The owner's view has a rail, so the body is the wide grid.
 */
function onTheLines(width: number): Story {
  return {
    ...viewportAt(width),
    ...page({ viewer: 'owner', task: openTask }),
    play: async ({ canvasElement }) => {
      await expectTitle(canvasElement, TITLE)
      expectTaskDetailOnLines(canvasElement, width)
    },
  }
}

export const OnTheLines390: Story = onTheLines(390)
export const OnTheLines820: Story = onTheLines(820)
export const OnTheLines1024: Story = onTheLines(1024)
export const OnTheLines1366: Story = onTheLines(1366)
export const OnTheLines1920: Story = onTheLines(1920)

// ------------------------------------------------------------- viewers

/** Signed out, task open: earn line and "Log in to quote". */
export const VisitorOpen: Story = {
  ...desktop,
  ...page({ viewer: 'visitor', task: openTask }),
  play: async ({ canvasElement }) => expectView(canvasElement, /You can earn/),
}

/** Signed in without a worker profile: "Become a worker". */
export const SignedInCustomerOpen: Story = {
  ...desktop,
  ...page({ viewer: 'nonWorker', task: openTask }),
  play: async ({ canvasElement }) => {
    await expectView(canvasElement, /You can earn/)
    await within(canvasElement).findByText(
      'Become a worker to quote on this task.',
    )
  },
}

/** Worker who has not quoted: the budget with "Send a quote". */
export const WorkerOpenNotQuoted: Story = {
  ...desktop,
  ...page({
    viewer: 'worker',
    task: storyTaskDetail({ quotes: [competitorQuote] }),
  }),
  play: async ({ canvasElement }) =>
    expectView(canvasElement, 'Open for quotes: 1 so far'),
}

/** Worker whose quote is waiting: their price against the budget, Edit quote. */
export const WorkerOpenQuoted: Story = {
  ...desktop,
  ...page({ viewer: 'worker', task: openTask }),
  play: async ({ canvasElement }) => expectView(canvasElement, 'Quote sent'),
}

/** Owner of a live task with no quotes yet: Preview, share and analytics. */
export const OwnerOpenNoQuotes: Story = {
  ...desktop,
  ...page({ viewer: 'owner', task: storyTaskDetail({ quotes: [] }) }),
  play: async ({ canvasElement }) =>
    expectView(canvasElement, 'Your task is reaching workers'),
}

/**
 * Owner with quotes (FE-682): they lead the page, right under the title, and
 * Compare quotes hands the keyboard and the screen reader to them.
 */
export const OwnerOpenWithQuotes: Story = {
  ...desktop,
  ...page({ viewer: 'owner', task: openTask }),
  play: async ({ canvasElement }) => {
    const quotes = await expectQuotesLead(canvasElement, '2 quotes')
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Compare 2 quotes' }),
    )
    await expectAtTheQuotes(quotes)
  },
}

/** Owner with a booking before the start time: Message the worker. */
export const OwnerBooked: Story = {
  ...desktop,
  ...page({
    viewer: 'owner',
    task: bookedTask,
    order: storyTaskOrder({
      bookedStart: '2030-06-10T09:00:00.000Z',
      bookedEnd: '2030-06-10T11:00:00.000Z',
    }),
  }),
  play: async ({ canvasElement }) => expectView(canvasElement, 'Worker booked'),
}

/** Booked worker once the time has started: slide to mark the job Done. */
export const WorkerBookedReady: Story = {
  ...desktop,
  ...page({ viewer: 'worker', task: bookedTask, order: storyTaskOrder() }),
  play: async ({ canvasElement }) =>
    expectView(canvasElement, 'Job time has started'),
}

/** The page, with somewhere for a pop-up to show. */
const withPopUps: Decorator = (Story) => (
  <>
    <Story />
    <AppToastHost />
  </>
)

/**
 * A refusal is said once, in the dialog that asked (FE-748): not on the page
 * behind it, nor in a pop-up, then or after the dialog is closed.
 */
async function expectSaidOnce(
  canvasElement: HTMLElement,
  { option, dialog, confirm, keep }: Record<string, string>,
) {
  // The story before may have left its reason behind as a pop-up.
  appToaster.remove()
  const page = within(canvasElement.ownerDocument.body)
  const options = await openPopover(
    await page.findByRole('button', { name: 'Task options' }),
  )
  await userEvent.click(
    await within(options).findByRole('button', { name: option }),
  )
  const asks = within(await page.findByRole('dialog', { name: dialog }))
  await userEvent.click(asks.getByRole('button', { name: confirm }))
  const reason = 'This task is suspended, so it can’t be changed.'
  await expect(await asks.findByRole('alert')).toHaveTextContent(reason)
  await expect(page.getAllByText(reason)).toHaveLength(1)

  await userEvent.click(asks.getByRole('button', { name: keep }))
  await waitFor(() => expect(page.queryByRole('dialog')).toBeNull(), {
    timeout: 3000,
  })
  await expect(page.queryAllByText(reason)).toHaveLength(0)
}

const refused = { kind: 'graphqlError', code: 'TASK_SUSPENDED' } as const

export const OwnerCancelRefused: Story = {
  ...desktop,
  decorators: [
    withPopUps,
    withTaskDetailStory(
      { viewer: 'owner', responses: { CancelTask: refused } },
      { maxWidth: '100%' },
    ),
  ],
  play: ({ canvasElement }) =>
    expectSaidOnce(canvasElement, {
      option: 'Cancel task',
      dialog: 'Cancel this task?',
      confirm: 'Cancel task',
      keep: 'Keep task',
    }),
}

export const WorkerCancelRefused: Story = {
  ...desktop,
  decorators: [
    withPopUps,
    withTaskDetailStory(
      {
        viewer: 'worker',
        task: bookedTask,
        order: storyTaskOrder({
          bookedStart: '2030-06-10T09:00:00.000Z',
          bookedEnd: '2030-06-10T11:00:00.000Z',
        }),
        responses: { RequestOrderCancellation: refused },
      },
      { maxWidth: '100%' },
    ),
  ],
  play: ({ canvasElement }) =>
    expectSaidOnce(canvasElement, {
      option: 'Cancel booking',
      dialog: 'Ask to cancel this booking?',
      confirm: 'Ask to cancel',
      keep: 'Keep booking',
    }),
}

/** Finished job, owner's side: the record, reviews and Review. */
export const OwnerCompleted: Story = {
  ...desktop,
  ...page({
    viewer: 'owner',
    task: bookedTask,
    order: storyInvoiceOrder('owner', 'paid'),
  }),
  play: async ({ canvasElement }) => expectView(canvasElement, 'Job complete'),
}

/** Owner of a cancelled task: Reopen task; Repost stays in Help & actions. */
export const OwnerCancelled: Story = {
  ...desktop,
  ...page({
    viewer: 'owner',
    task: storyTaskDetail({ status: TaskStatus.Cancelled, canReopen: true }),
  }),
  play: async ({ canvasElement }) => {
    await expectView(canvasElement, 'Task cancelled')
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Reopen task' })
    await canvas.findByRole('link', { name: 'Repost this task' })
  },
}

/**
 * Owner of a booked task whose booking was cancelled (BE-113): the task stays
 * AWARDED, and the API says it can be reopened. Reopen task is the main
 * button; Repost stays in Help & actions.
 */
export const OwnerBookingCancelledReopen: Story = {
  ...desktop,
  ...page({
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
      closedAt: '2026-10-15T10:00:00.000Z',
    }),
  }),
  play: async ({ canvasElement }) => {
    await expectView(canvasElement, 'Booking cancelled')
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Reopen task' })
    await canvas.findByRole('link', { name: 'Repost this task' })
  },
}

// ------------------------------------------------- suspensions (BE-108)

/** The notice sits above the Task summary: it comes first on the page. */
async function expectNoticeFirst(
  canvasElement: HTMLElement,
  notice: string,
  headline: string | RegExp,
) {
  const canvas = within(canvasElement)
  const noticeHeading = await canvas.findByRole(
    'heading',
    { name: notice },
    { timeout: 4000 },
  )
  const summary = await canvas.findByRole('heading', {
    level: 2,
    name: headline,
  })
  await expect(
    noticeHeading.compareDocumentPosition(summary) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
}

/**
 * Owner of an open task Slashie suspended: the notice, and Help & actions
 * without Edit or Cancel task (Share and Repost stay). Preview stays.
 */
export const OwnerTaskSuspended: Story = {
  ...desktop,
  ...page({
    viewer: 'owner',
    task: storyTaskDetail({
      suspension: { bySlashie: true, posterSuspended: false },
    }),
  }),
  play: async ({ canvasElement }) => {
    await expectNoticeFirst(canvasElement, 'This task is suspended', '2 quotes')
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Preview' })
    await canvas.findByRole('link', { name: 'Contact support' })
    await canvas.findByRole('button', { name: 'Share task' })
    await expect(canvas.queryByRole('link', { name: 'Edit task' })).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: 'Cancel task' }),
    ).toBeNull()
    await expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
  },
}

/**
 * Customer of a suspended worker: the notice with Reopen task, Message
 * stays, and no Reschedule or Cancel booking.
 */
export const CustomerWorkerSuspended: Story = {
  ...desktop,
  ...page({
    viewer: 'owner',
    // The API offers the owner the reopen (`Task.canReopen`).
    task: { ...bookedTask, canReopen: true },
    order: storyTaskOrder({
      bookedStart: '2030-06-10T09:00:00.000Z',
      bookedEnd: '2030-06-10T11:00:00.000Z',
      counterpartySuspension: {
        role: OrderPartyRole.Worker,
        name: 'Jordan Lee',
        canReopen: true,
      },
    }),
  }),
  play: async ({ canvasElement }) => {
    await expectNoticeFirst(
      canvasElement,
      'Jordan Lee’s account has been suspended',
      'Worker booked',
    )
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Reopen task' })
    await expect(
      canvas.queryByRole('button', { name: 'Reschedule' }),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: 'Cancel booking' }),
    ).toBeNull()
  },
}

/** Booked worker whose customer is suspended: the on-hold notice only. */
export const WorkerCustomerSuspended: Story = {
  ...phone,
  ...page({
    viewer: 'worker',
    task: {
      ...bookedTask,
      suspension: { bySlashie: false, posterSuspended: true },
    },
    order: storyTaskOrder({
      bookedStart: '2030-06-10T09:00:00.000Z',
      bookedEnd: '2030-06-10T11:00:00.000Z',
      counterpartySuspension: {
        role: OrderPartyRole.Customer,
        name: 'Alex Chen',
        canReopen: false,
      },
    }),
  }),
  play: ({ canvasElement }) =>
    expectNoticeFirst(
      canvasElement,
      'Alex Chen’s account has been suspended',
      'You are booked for this job',
    ),
}

/**
 * Worker whose quote stayed pending while someone else is booked (BE-113):
 * the page says "Booked by someone else", and nothing else about it.
 */
export const WorkerBookedByOther: Story = {
  ...desktop,
  ...page({
    viewer: 'worker',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.Booked,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    await expectView(canvasElement, 'Booked by someone else')
    await within(canvasElement).findByRole('link', {
      name: 'Browse other tasks',
    })
    await within(canvasElement).findByRole('button', {
      name: 'Withdraw quote',
    })
  },
}

/**
 * Worker whose quote stayed pending after the booking was cancelled and the
 * owner hasn't reopened the task (BE-116): "Booking cancelled", Browse other
 * tasks, and Withdraw quote in Help & actions.
 */
export const WorkerOtherBookingEnded: Story = {
  ...desktop,
  ...page({
    viewer: 'worker',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.None,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
    }),
  }),
  play: async ({ canvasElement }) => {
    await expectView(canvasElement, 'Booking cancelled')
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Browse other tasks' })
    await canvas.findByRole('button', { name: 'Withdraw quote' })
  },
}

/** Anyone not on the booking, task booked: read-only, no main button. */
export const VisitorAwarded: Story = {
  ...desktop,
  ...page({ viewer: 'visitor', task: bookedTask }),
  play: async ({ canvasElement }) => expectView(canvasElement, 'Worker booked'),
}

/** Anyone not on the booking, job complete (BE-113): read-only, no main button. */
export const VisitorCompleted: Story = {
  ...desktop,
  ...page({
    viewer: 'visitor',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus: TaskBookingStatus.Completed,
      quotes: [],
    }),
  }),
  play: async ({ canvasElement }) =>
    expectView(canvasElement, 'Task completed'),
}

/** Owner preview: the page exactly as a signed-out visitor sees it. */
export const OwnerPreviewAsGuest: Story = {
  ...desktop,
  ...page({ viewer: 'owner', task: openTask }),
  render: (args) => (
    <TaskDetailProvider
      taskId={args.taskId}
      initialTask={openTask}
      viewAs="guest"
      captureView={false}
    >
      <TaskDetailBody taskId={args.taskId} />
    </TaskDetailProvider>
  ),
  play: async ({ canvasElement }) => expectView(canvasElement, /You can earn/),
}

// --------------------------------------------------------------- phone

/** Phone, loading: map band, the bar, skeleton title and skeleton summary. */
export const PhoneLoading: Story = {
  ...phone,
  decorators: [withTaskDetailPending('loading')],
}

/** Phone, signed out: the main button pins to the bottom. */
export const PhoneVisitorOpen: Story = {
  ...phone,
  ...page({ viewer: 'visitor', task: openTask }),
  play: async ({ canvasElement }) => expectView(canvasElement, /You can earn/),
}

/**
 * Phone, owner with quotes: Compare quotes is pinned to the bottom, and steps
 * aside once the quotes are in front, off their Accept buttons and out of the
 * tab order. Past the quotes it comes back. Analytics and Activity open as
 * sheets.
 */
export const PhoneOwnerOpenWithQuotes: Story = {
  ...phone,
  ...page({ viewer: 'owner', task: openTask }),
  play: async ({ canvasElement }) => {
    const quotes = await expectQuotesLead(canvasElement, '2 quotes')
    const compare = await within(canvasElement.ownerDocument.body).findByRole(
      'button',
      { name: 'Compare 2 quotes' },
    )
    await expect(compare).toBeVisible()
    await userEvent.click(compare)
    await expectAtTheQuotes(quotes)
    await waitFor(() => expect(compare).not.toBeVisible())

    within(canvasElement)
      .getByRole('button', { name: /Activity/ })
      .scrollIntoView({ block: 'end' })
    await waitFor(() => expect(compare).toBeVisible())
  },
}

/** Forty minutes before the booked start, on the day (FE-718). */
const soon = {
  bookedStart: new Date(Date.now() + 40 * 60_000).toISOString(),
  bookedEnd: new Date(Date.now() + 160 * 60_000).toISOString(),
}
/** What the API holds once the worker chose "About 20 minutes". */
const onTheWay = {
  at: new Date().toISOString(),
  minutes: 20,
  dueAt: new Date(Date.now() + 20 * 60_000).toISOString(),
}
/** The page with the app's toasts, which the root layout mounts. */
const withToasts: Decorator = (Story) => (
  <>
    <Story />
    <AppToastHost />
  </>
)
const setOffPage: Partial<TaskDetailStoryConfig> = {
  viewer: 'worker',
  task: bookedTask,
  order: storyTaskOrder({ ...soon, canMarkOnTheWay: true }),
  responses: {
    MarkOrderOnTheWay: {
      kind: 'data',
      data: {
        markOrderOnTheWay: {
          __typename: 'Order',
          id: storyTaskOrder().id,
          status: OrderStatus.Active,
          canMarkOnTheWay: false,
          onTheWay: { __typename: 'OrderOnTheWay', ...onTheWay },
        },
      },
    },
  },
}
const onTheWayPage: Partial<TaskDetailStoryConfig> = {
  viewer: 'owner',
  task: bookedTask,
  order: storyTaskOrder({ ...soon, onTheWay }),
}

/**
 * Phone, booked worker on the day of the job (FE-718): "I’m on my way" pinned
 * at the bottom. A choice sends it, and the page follows.
 */
export const PhoneWorkerSetOff: Story = {
  ...phone,
  decorators: [
    withToasts,
    withTaskDetailStory(setOffPage, { maxWidth: '100%' }),
  ],
  play: async ({ canvasElement }) =>
    expectView(canvasElement, 'You are booked for this job'),
}

/** The same in Traditional Chinese. */
export const PhoneWorkerSetOffZhHk: Story = {
  ...phone,
  ...pageInChinese(setOffPage),
  play: async ({ canvasElement }) =>
    expectView(canvasElement, '你已獲預約做這份工作'),
}

/** Phone, the customer while the worker is on the way (FE-718). */
export const PhoneOwnerOnTheWay: Story = {
  ...phone,
  ...page(onTheWayPage),
  play: async ({ canvasElement }) =>
    expectView(canvasElement, 'Jordan Lee is on the way'),
}

/** The same in Traditional Chinese. */
export const PhoneOwnerOnTheWayZhHk: Story = {
  ...phone,
  ...pageInChinese(onTheWayPage),
  play: async ({ canvasElement }) =>
    expectView(canvasElement, 'Jordan Lee 正在途中'),
}

/** Phone, booked worker: slide to Done pinned at the bottom. */
export const PhoneWorkerBookedReady: Story = {
  ...phone,
  ...page({ viewer: 'worker', task: bookedTask, order: storyTaskOrder() }),
  play: async ({ canvasElement }) =>
    expectView(canvasElement, 'Job time has started'),
}

// ------------------------------------------ a phone held sideways (FE-685)

const LONG_TITLE =
  'Take down three double wardrobes, carry them to the garage and build the new ones in the bedrooms'

/**
 * The page has just opened: the whole title and its status are under the bar
 * and above the wash of the pinned button.
 */
async function expectTitleInView(canvasElement: HTMLElement) {
  await expectTitle(canvasElement, LONG_TITLE)
  const body = canvasElement.ownerDocument.body
  const top = (selector: string) =>
    body.querySelector(selector)?.getBoundingClientRect().top ?? Number.NaN
  const heading = within(canvasElement).getByRole('heading', { level: 1 })
  await expect(heading.getBoundingClientRect().top).toBeGreaterThan(
    HEADER_BAR_H,
  )
  // The line under the title's block, below its last line and its status.
  await waitFor(() =>
    expect(top('[data-task-title-line]')).toBeLessThan(
      top('[data-task-detail-main-cta-fade]'),
    ),
  )
}

/** The map takes less of the window, so the title is on the first screen. */
export const SidewaysOwnerOpenWithQuotes: Story = {
  ...viewportAt(844, 390),
  ...page({ viewer: 'owner', task: storyTaskDetail({ title: LONG_TITLE }) }),
  play: async ({ canvasElement }) => expectTitleInView(canvasElement),
}

/** The smallest phone on its side, with the pinned card and its two lines. */
export const SidewaysWorkerBookedReady: Story = {
  ...viewportAt(667, 375),
  ...page({
    viewer: 'worker',
    task: { ...bookedTask, title: LONG_TITLE },
    order: storyTaskOrder(),
  }),
  play: async ({ canvasElement }) => expectTitleInView(canvasElement),
}

/** Phone, task not found. */
export const PhoneNotFound: Story = {
  ...phone,
  ...page({ viewer: 'visitor', task: undefined }),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Task not found')
  },
}

/** Story-only: the page scrolls in a pane, as in the app's `main`. */
const withPane: Decorator = (Story) => (
  <Box data-pane="" h="480px" overflowY="auto">
    <Story />
  </Box>
)

const here = () => window.location.pathname + window.location.search

function paneOf(canvasElement: HTMLElement) {
  return canvasElement.querySelector('[data-pane]') as HTMLElement
}

/** Back from a worker's profile: the task is where it was, once it is in. */
export const BackToTheSamePlace: Story = {
  decorators: [withPane, withTaskDetailStory({}, { maxWidth: '100%' })],
  beforeEach: () => {
    savePlace(here(), 300)
    markBack(window.location.href)
    return clearPlaces
  },
  play: async ({ canvasElement }) => {
    await expectTitle(canvasElement, TITLE)
    await waitFor(() => expect(paneOf(canvasElement).scrollTop).toBe(300))
  },
}

/** Story-only: a parent's ref runs after the page's own, in the same draw. */
const hearBackLate = (node: HTMLDivElement | null) => {
  if (node) window.dispatchEvent(new PopStateEvent('popstate'))
}

/**
 * The router draws the page it goes back to before `popstate` reaches a
 * listener added after its own: the place is still restored.
 */
export const BackHeardAfterThePageIsDrawn: Story = {
  decorators: [
    withPane,
    withTaskDetailStory({}, { maxWidth: '100%' }),
    (Story) => (
      <Box ref={hearBackLate}>
        <Story />
      </Box>
    ),
  ],
  beforeEach: () => {
    clearPlaces()
    savePlace(here(), 300)
    return clearPlaces
  },
  play: async ({ canvasElement }) => {
    await expectTitle(canvasElement, TITLE)
    await waitFor(() => expect(paneOf(canvasElement).scrollTop).toBe(300))
  },
}

/**
 * Back with the connection down, then Try again: still where it was (FE-746).
 * The card that said it couldn't load was not the page.
 */
export const BackThenTryAgain: Story = {
  decorators: [withPane, withTaskDetailPending('viewerErrorOnce')],
  beforeEach: BackToTheSamePlace.beforeEach,
  play: async ({ canvasElement }) => {
    await expectTryAgainLoads(canvasElement)
    await expectTitle(canvasElement, TITLE)
    await waitFor(() => expect(paneOf(canvasElement).scrollTop).toBe(300))
  },
}

/** Any other arrival starts at the top, and the old place is forgotten. */
export const AFreshVisitStartsAtTheTop: Story = {
  decorators: [withPane, withTaskDetailStory({}, { maxWidth: '100%' })],
  beforeEach: () => {
    clearPlaces()
    savePlace(here(), 300)
    return clearPlaces
  },
  play: async ({ canvasElement }) => {
    await expectTitle(canvasElement, TITLE)
    await waitFor(() => expect(readPlace(here())).toBe(0))
    await expect(paneOf(canvasElement).scrollTop).toBe(0)
  },
}

/** The page's own Back says it is one, so the list it opens keeps its place. */
export const BackSaysItIsBack: Story = {
  ...page({ viewer: 'visitor' }),
  beforeEach: () => clearPlaces,
  play: async ({ canvasElement }) => {
    await expectTitle(canvasElement, TITLE)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Go back' }),
    )
    await expect(getRouter().push).toHaveBeenCalled()
    await expect(isGoingBack()).toBe(true)
  },
}

/** The owner's preview was opened from the task: its Back returns there. */
export const PreviewBackGoesToThePageBefore: Story = {
  ...page({ viewer: 'visitor' }),
  beforeEach: () => {
    const before = window.location.href
    // A second entry, so there is a page to go back to.
    window.history.pushState(null, '', '/tasks/task-1/preview')
    return () => window.history.replaceState(null, '', before)
  },
  play: async ({ canvasElement }) => {
    await expectTitle(canvasElement, TITLE)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Go back' }),
    )
    await expect(getRouter().back).toHaveBeenCalledTimes(1)
    await expect(getRouter().push).not.toHaveBeenCalled()
  },
}

/** A row in My tasks seeded the page, then it could not load: say so. */
export const LoadErrorFromARow: Story = {
  ...desktop,
  decorators: [withTaskDetailPending('seededError')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('alert', { name: 'Couldn’t load this task' })
    expect(canvas.queryByText('Task not found')).toBeNull()
  },
}
