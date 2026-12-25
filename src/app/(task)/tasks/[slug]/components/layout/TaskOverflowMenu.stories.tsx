import { Box } from '@chakra-ui/react'
import {
  OrderCloseKind,
  OrderRequestKind,
  OrderStatus,
  QuoteStatus,
  TaskBookingStatus,
  TaskStatus,
} from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { phone390 } from '@/app/(dashboard)/components/ui/dialogSpacing.testing'
import { openDrawer } from '@/ui/Drawer/drawerSpacing.testing'
import {
  expectFirstRowUnderTitle,
  expectPanelPadding,
  expectRowsAreRows,
  openPopover,
} from '@/ui/Dropdown/menuSpacing.testing'

import { withTaskDetailStory } from '../../helpers/taskDetailStoryDecorator'
import {
  STORY_OWNER_ID,
  STORY_TASK_ID,
  type TaskDetailStoryConfig,
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from '../../helpers/taskDetailStoryFixtures'
import {
  TaskHelpOverflowTrigger,
  TaskOverflowActions,
} from './TaskOverflowMenu'

/**
 * The task options menu: a popover on web, a bottom sheet on phones. It holds
 * the view's booking actions, then share, edit or repost, safety, help,
 * report and cancel. Booking actions open dialogs that outlive the menu.
 * Shown through its three-dots trigger, as the page header's bar uses it.
 */
const meta = {
  title: 'Task detail/Layout/TaskOverflowMenu',
  component: TaskHelpOverflowTrigger,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <Box minH="440px" display="flex" justifyContent="flex-end">
        <Story />
      </Box>
    ),
  ],
} satisfies Meta<typeof TaskHelpOverflowTrigger>

export default meta
type Story = StoryObj<typeof meta>

const desktop = { globals: { viewport: { value: 'desktop' } } } as const
const phone = { globals: { viewport: { value: 'mobile1' } } } as const

const FUTURE_START = '2030-06-10T09:00:00.000Z'
const FUTURE_END = '2030-06-10T11:00:00.000Z'

/** An open task before its first quote: the main button is Preview. */
const noQuotesYet = storyTaskDetail({ quotes: [] })

const bookedTask = storyTaskDetail({
  status: TaskStatus.Awarded,
  quotes: [storyTaskQuote({ status: QuoteStatus.Accepted })],
})

function menu(config: Partial<TaskDetailStoryConfig>) {
  return { decorators: [withTaskDetailStory(config)] }
}

/** Where the open menu renders: in place on web, in a sheet on phones. */
const surface = (canvasElement: HTMLElement, onPhone: boolean) =>
  onPhone ? within(canvasElement.ownerDocument.body) : within(canvasElement)

async function openMenu(canvasElement: HTMLElement, onPhone = false) {
  const canvas = within(canvasElement)
  await userEvent.click(
    await canvas.findByRole('button', { name: 'Task options' }),
  )
  return surface(canvasElement, onPhone)
}

/** Closed: just the three-dots button. */
export const Closed: Story = {
  ...desktop,
  ...menu({ viewer: 'owner' }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = await canvas.findByRole('button', { name: 'Task options' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  },
}

/** Owner of an open task: share, edit, safety and Cancel task. */
export const OwnerOpenTask: Story = {
  ...desktop,
  ...menu({ viewer: 'owner', task: noQuotesYet }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Share task' })
    await panel.findByRole('link', { name: 'Edit task' })
    await panel.findByRole('link', { name: 'Paying & meeting safely' })
    expect(panel.queryByRole('link', { name: 'Get help' })).toBeNull()
    await panel.findByRole('button', { name: 'Cancel task' })
    expect(panel.queryByRole('button', { name: 'Report task' })).toBeNull()
  },
}

/**
 * Owner with Slashie Pro (FE-603): Find worker took the page's main button
 * from Preview, so Preview task is a row here, after Edit task.
 */
export const OwnerWithProHasPreview: Story = {
  ...desktop,
  ...menu({ viewer: 'owner', pro: true, task: noQuotesYet }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    const preview = await panel.findByRole('link', { name: 'Preview task' })
    await expect(preview).toHaveAttribute(
      'href',
      `/tasks/${STORY_TASK_ID}/preview`,
    )
    const edit = panel.getByRole('link', { name: 'Edit task' })
    await expect(
      edit.compareDocumentPosition(preview) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    // Find worker is the main button, so it is not a row as well.
    await expect(panel.queryByRole('link', { name: 'Find worker' })).toBeNull()
  },
}

/**
 * Quotes to choose from (FE-682): Compare quotes took the main button, so
 * Preview task is a row here, for every owner.
 */
export const OwnerWithQuotesHasPreview: Story = {
  ...desktop,
  ...menu({ viewer: 'owner' }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await expect(
      await panel.findByRole('link', { name: 'Preview task' }),
    ).toHaveAttribute('href', `/tasks/${STORY_TASK_ID}/preview`)
    await expect(panel.queryByRole('link', { name: 'Find worker' })).toBeNull()
  },
}

/** The same with Slashie Pro: Find worker is a row too, above Preview task. */
export const OwnerWithQuotesAndProHasFindWorker: Story = {
  ...desktop,
  ...menu({ viewer: 'owner', pro: true }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    const find = await panel.findByRole('link', { name: 'Find worker' })
    await expect(find).toHaveAttribute(
      'href',
      `/tasks/${STORY_TASK_ID}/find-worker`,
    )
    await expect(
      panel
        .getAllByRole('link')
        .map((row) => row.textContent)
        .slice(0, 3),
    ).toEqual(['Edit task', 'Find worker', 'Preview task'])
  },
}

/** Without Pro the main button is Preview, so the menu has no such row. */
export const OwnerWithoutProHasNoPreviewRow: Story = {
  ...desktop,
  ...menu({ viewer: 'owner', task: noQuotesYet }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('link', { name: 'Edit task' })
    await expect(panel.queryByRole('link', { name: 'Preview task' })).toBeNull()
  },
}

/**
 * Share copies the task's own link, even when the page was opened from
 * Search with the sharer's map position in its address (FE-475).
 */
export const ShareCopiesTheTaskLink: Story = {
  ...desktop,
  ...menu({ viewer: 'visitor' }),
  play: async ({ canvasElement }) => {
    const win = canvasElement.ownerDocument.defaultView as Window
    const before = win.location.href
    // The page as Search opens it: the sharer's map centre in the address.
    win.history.replaceState(
      win.history.state,
      '',
      `${win.location.pathname}?from=search&lat=51.50735&lng=-0.12776`,
    )
    const realShare = win.navigator.share
    const copied: string[] = []
    const realWrite = win.navigator.clipboard?.writeText
    Object.defineProperty(win.navigator, 'share', {
      value: undefined,
      configurable: true,
    })
    Object.defineProperty(win.navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          copied.push(text)
        },
      },
      configurable: true,
    })
    try {
      const panel = await openMenu(canvasElement)
      await userEvent.click(
        await panel.findByRole('button', { name: 'Share task' }),
      )
      await waitFor(() => expect(copied).toHaveLength(1))
      const url = new URL(copied[0] ?? '')
      await expect(url.pathname).toMatch(/^\/tasks\/[^/]+$/)
      await expect(url.search).toBe('')
      await expect(copied[0]).not.toMatch(/lat|lng|from=/)
    } finally {
      win.history.replaceState(win.history.state, '', before)
      Object.defineProperty(win.navigator, 'share', {
        value: realShare,
        configurable: true,
      })
      Object.defineProperty(win.navigator, 'clipboard', {
        value: { writeText: realWrite },
        configurable: true,
      })
    }
  },
}

/**
 * The popover's frame on the spacing steps (FE-481 menus): the panel pads the
 * rows 8 on every side (the rows used to add 4 of their own inside the panel's
 * 4), and the rows stay rows: 44 tall, 4 apart.
 */
export const OwnerOpenTaskSpacing: Story = {
  ...desktop,
  ...menu({ viewer: 'owner', task: noQuotesYet }),
  play: async ({ canvasElement }) => {
    const trigger = await within(canvasElement).findByRole('button', {
      name: 'Task options',
    })
    const panel = await openPopover(trigger)
    await expectPanelPadding(panel)
    const rows = [...panel.querySelectorAll('a, button')]
    await expect(rows).toHaveLength(4)
    await expectRowsAreRows(rows, 4)
  },
}

/** A visitor: share, safety and Report task; nothing to edit or cancel. */
export const Visitor: Story = {
  ...desktop,
  ...menu({ viewer: 'visitor' }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Report task' })
    expect(panel.queryByRole('link', { name: 'Edit task' })).toBeNull()
    expect(panel.queryByRole('button', { name: 'Cancel task' })).toBeNull()
  },
}

/** Owner of a finished job: Repost this task replaces edit and cancel. */
export const OwnerFinishedJob: Story = {
  ...desktop,
  ...menu({
    viewer: 'owner',
    task: bookedTask,
    order: storyTaskOrder({
      status: OrderStatus.Completed,
      closedAt: '2026-06-10T17:00:00.000Z',
    }),
  }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('link', { name: 'Repost this task' })
    expect(panel.queryByRole('link', { name: 'Edit task' })).toBeNull()
  },
}

/** Booked before the start time: Reschedule and Cancel booking come first. */
export const BookedBeforeStart: Story = {
  ...desktop,
  ...menu({
    viewer: 'worker',
    task: bookedTask,
    order: storyTaskOrder({ bookedStart: FUTURE_START, bookedEnd: FUTURE_END }),
  }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Reschedule' })
    await panel.findByRole('button', { name: 'Cancel booking' })
  },
}

/** Your own reschedule request is pending: Withdraw request. */
export const OwnRequestPending: Story = {
  ...desktop,
  ...menu({
    viewer: 'owner',
    task: bookedTask,
    order: storyTaskOrder({
      status: OrderStatus.Rescheduling,
      bookedStart: FUTURE_START,
      bookedEnd: FUTURE_END,
      pendingRequest: {
        kind: OrderRequestKind.Reschedule,
        requestedByUserId: STORY_OWNER_ID,
        requestedAt: '2026-10-15T10:00:00.000Z',
        proposedSlots: [
          {
            id: 'slot-r1',
            start: '2030-06-12T09:00:00.000Z',
            end: '2030-06-12T11:00:00.000Z',
          },
        ],
      },
    }),
  }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Withdraw request' })
  },
}

/**
 * A booking still stored in the retired "conflict" status reads like any
 * booking past its start: Ask to cancel booking and Report profile.
 */
export const LegacyConflict: Story = {
  ...desktop,
  ...menu({
    viewer: 'owner',
    task: bookedTask,
    order: storyTaskOrder({ status: OrderStatus.Conflict }),
  }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Ask to cancel booking' })
    await panel.findByRole('button', { name: 'Report profile' })
  },
}

/**
 * A worker whose quote is still pending once someone else is booked, or the
 * booking ended (BE-116): there is no booking to change, so Withdraw quote
 * comes first, then the task ones. Nothing is pressed: it would send it.
 */
function notOnTheBooking(
  bookingStatus: TaskBookingStatus,
  over: Partial<Parameters<typeof storyTaskDetail>[0]> = {},
) {
  return menu({
    viewer: 'worker',
    task: storyTaskDetail({
      status: TaskStatus.Awarded,
      bookingStatus,
      quotes: [storyTaskQuote({ status: QuoteStatus.Pending })],
      ...over,
    }),
  })
}

/** Booked by someone else: Withdraw quote, and no booking actions. */
export const WorkerBookedByOther: Story = {
  ...desktop,
  ...notOnTheBooking(TaskBookingStatus.Booked),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Withdraw quote' })
    await panel.findByRole('button', { name: 'Share task' })
    await panel.findByRole('button', { name: 'Report task' })
    expect(panel.queryByRole('button', { name: 'Reschedule' })).toBeNull()
    expect(panel.queryByRole('button', { name: 'Cancel booking' })).toBeNull()
  },
}

/** Someone else's job is complete: Withdraw quote. */
export const WorkerCompletedByOther: Story = {
  ...desktop,
  ...notOnTheBooking(TaskBookingStatus.Completed),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Withdraw quote' })
  },
}

/** The booking ended and the task isn't reopened: Withdraw quote. */
export const WorkerOtherBookingEnded: Story = {
  ...desktop,
  ...notOnTheBooking(TaskBookingStatus.None),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Withdraw quote' })
  },
}

/** Phone: Withdraw quote is in the sheet too. */
export const PhoneWorkerBookedByOther: Story = {
  ...phone,
  ...notOnTheBooking(TaskBookingStatus.Booked),
  play: async ({ canvasElement }) => {
    const sheet = await openMenu(canvasElement, true)
    await sheet.findByRole('button', { name: 'Withdraw quote' })
  },
}

/** A suspended task changes nothing, so there is nothing to withdraw (BE-108). */
export const WorkerBookedByOtherSuspended: Story = {
  ...desktop,
  ...notOnTheBooking(TaskBookingStatus.Booked, {
    suspension: { bySlashie: true, posterSuspended: false },
  }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Share task' })
    expect(panel.queryByRole('button', { name: 'Withdraw quote' })).toBeNull()
  },
}

/** A visitor with no quote of their own has nothing to withdraw. */
export const VisitorBookedTask: Story = {
  ...desktop,
  ...menu({ viewer: 'visitor', task: bookedTask }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await panel.findByRole('button', { name: 'Share task' })
    expect(panel.queryByRole('button', { name: 'Withdraw quote' })).toBeNull()
  },
}

/** Cancel booking closes the menu and opens its confirm dialog. */
export const CancelBookingOpensDialog: Story = {
  ...desktop,
  ...menu({
    viewer: 'worker',
    task: bookedTask,
    order: storyTaskOrder({ bookedStart: FUTURE_START, bookedEnd: FUTURE_END }),
  }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await userEvent.click(
      await panel.findByRole('button', { name: 'Cancel booking' }),
    )
    const page = within(canvasElement.ownerDocument.body)
    await page.findByRole('dialog', { name: 'Ask to cancel this booking?' })
  },
}

/** Cancel task closes the menu and asks first: nothing is cancelled yet. */
export const CancelTaskOpensDialog: Story = {
  ...desktop,
  ...menu({ viewer: 'owner' }),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await userEvent.click(
      await panel.findByRole('button', { name: 'Cancel task' }),
    )
    const page = within(canvasElement.ownerDocument.body)
    const dialog = within(
      await page.findByRole('dialog', { name: 'Cancel this task?' }),
    )
    await dialog.findByRole('button', { name: 'Keep task' })
  },
}

/** Withdraw quote closes the menu and asks first: nothing is withdrawn yet. */
export const WithdrawQuoteOpensDialog: Story = {
  ...desktop,
  ...notOnTheBooking(TaskBookingStatus.Booked),
  play: async ({ canvasElement }) => {
    const panel = await openMenu(canvasElement)
    await userEvent.click(
      await panel.findByRole('button', { name: 'Withdraw quote' }),
    )
    const page = within(canvasElement.ownerDocument.body)
    const dialog = within(
      await page.findByRole('dialog', { name: 'Withdraw your quote?' }),
    )
    await dialog.findByRole('button', { name: 'Keep quote' })
  },
}

/** Phone: the same menu as a bottom sheet. */
export const PhoneOwnerOpenTask: Story = {
  ...phone,
  ...menu({ viewer: 'owner' }),
  play: async ({ canvasElement }) => {
    const sheet = await openMenu(canvasElement, true)
    await sheet.findByRole('dialog')
    await sheet.findByRole('button', { name: 'Cancel task' })
  },
}

/**
 * Phone, the sheet at 390: the first row is 24 under the title (the sheet's
 * header-to-body step, no padding of the menu's own on top of it), and the rows
 * keep their 44 and their 4 apart.
 */
export const PhoneOwnerOpenTaskSpacing: Story = {
  ...phone390,
  ...menu({ viewer: 'owner', task: noQuotesYet }),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'Task options',
      }),
    )
    const { dialog, title } = await openDrawer(canvasElement, 'Task options')
    const rows = [...dialog.querySelectorAll('a, button')].filter(
      (row) => row.getAttribute('aria-label') !== 'Close',
    )
    await expect(rows).toHaveLength(4)
    await expectFirstRowUnderTitle(title, rows[0] as Element)
    await expectRowsAreRows(rows, 4)
    // The rows' icons start on the sheet title's left line (the box is 8 wider).
    const line = title.getBoundingClientRect().left
    for (const row of rows) {
      await expect(row.getBoundingClientRect().left).toBe(line - 8)
      await expect(
        (row.querySelector('svg') as SVGElement).getBoundingClientRect().left,
      ).toBe(line)
    }
  },
}

/** Phone, booked: Reschedule opens its dialog and keeps it after the sheet closes. */
export const PhoneRescheduleOpensDialog: Story = {
  ...phone,
  ...menu({
    viewer: 'worker',
    task: bookedTask,
    order: storyTaskOrder({ bookedStart: FUTURE_START, bookedEnd: FUTURE_END }),
  }),
  play: async ({ canvasElement }) => {
    const sheet = await openMenu(canvasElement, true)
    await userEvent.click(
      await sheet.findByRole('button', { name: 'Reschedule' }),
    )
    await waitFor(() =>
      expect(
        sheet.getByRole('dialog', { name: 'Propose new times' }),
      ).toBeVisible(),
    )
  },
}

/**
 * Phone, once the booked time has started (FE-641): the sheet's first row is
 * Ask to cancel booking, and it opens the confirm after the sheet closes. No
 * "Something went wrong": Done and Failed are retired.
 */
export const PhoneAskToCancelFirst: Story = {
  ...phone,
  ...menu({ viewer: 'worker', task: bookedTask, order: storyTaskOrder() }),
  play: async ({ canvasElement }) => {
    const sheet = await openMenu(canvasElement, true)
    const first = await sheet.findByRole('button', {
      name: 'Ask to cancel booking',
    })
    const rows = [...sheet.getByRole('dialog').querySelectorAll('a, button')]
    await expect(
      rows.filter((row) => row.getAttribute('aria-label') !== 'Close')[0],
    ).toBe(first)
    await expect(
      sheet.queryByRole('button', { name: 'Something went wrong' }),
    ).toBeNull()
    await userEvent.click(first)
    await waitFor(() =>
      expect(
        sheet.getByRole('dialog', { name: 'Ask to cancel this booking?' }),
      ).toBeVisible(),
    )
  },
}
