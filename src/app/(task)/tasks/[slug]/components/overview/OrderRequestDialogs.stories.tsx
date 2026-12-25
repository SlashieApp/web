import { QuoteStatus, TaskStatus } from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import {
  barButton,
  bodyColumn,
  expectNoHorizontalOverflow,
  expectPhoneWidth,
  expectSentenceConfirm,
  gapsBetweenChildren,
  openDialog,
  phone390,
} from '@/app/(dashboard)/components/ui/dialogSpacing.testing'
import { formSpace } from '@/theme/styles'
import { gapBelow, gapBeside } from '@/ui/FormField/formGap.testing'
import { expectOnScreen } from '@/ui/Modal/onScreen.testing'
import { expectField, scrollToEnd } from '@/ui/Modal/taskDialogSpacing.testing'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { partsOf, timeOf } from '@/ui/TimeSlotPicker/timeSlotPicker.testing'
import { AppToastHost, appToaster } from '@/utils/appToast'

import { withTaskDetailStory } from '../../helpers/taskDetailStoryDecorator'
import {
  storyTaskDetail,
  storyTaskOrder,
  storyTaskQuote,
} from '../../helpers/taskDetailStoryFixtures'
import { OrderCancelDialog, OrderRescheduleDialog } from './OrderRequestDialogs'

const order = storyTaskOrder({ bookedStart: '2030-06-10T09:00:00.000Z' })

const meta = {
  title: 'Task detail/Overview/OrderRequestDialogs',
  component: OrderRescheduleDialog,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [withTaskDetailStory({ viewer: 'customer', order })],
  args: { open: true, onOpenChange: fn(), counterpartName: 'Jordan' },
} satisfies Meta<typeof OrderRescheduleDialog>

export default meta
type Story = StoryObj<typeof meta>

/** The dialogs portal to the page, outside the story canvas. */
const page = (canvasElement: HTMLElement) =>
  within(canvasElement.ownerDocument.body)

/** Propose one or two new times; the other person picks one or keeps the booking. */
export const Reschedule: Story = {
  play: async ({ canvasElement }) => {
    await page(canvasElement).findByRole('dialog', {
      name: 'Propose new times',
    })
  },
}

/** Sending without a day and start time shows what is missing. */
export const RescheduleMissingTime: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(
      await page(canvasElement).findByRole('dialog', {
        name: 'Propose new times',
      }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Send request' }))
    await dialog.findByText('Pick a day and a start time.')
  },
}

/**
 * No day picked: Send request takes the person to what is missing, not leaving
 * them on the button with it scrolled away. On a phone held sideways the day
 * and the words under it are both in view.
 */
export const RescheduleFocusesMissing: Story = {
  ...viewportAt(667, 375),
  play: async ({ canvasElement }) => {
    const dialog = within(
      await page(canvasElement).findByRole('dialog', {
        name: 'Propose new times',
      }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Send request' }))
    await waitFor(() =>
      expect(
        canvasElement.ownerDocument.activeElement?.hasAttribute(
          'data-slot-missing',
        ),
      ).toBe(true),
    )
    const words = dialog.getByText('Pick a day and a start time.')
    await waitFor(() => expectOnScreen(words))
    const day = canvasElement.ownerDocument.activeElement as HTMLElement
    const body = day.closest('.chakra-dialog__body') as HTMLElement
    // The whole day and the whole line, between the header and the buttons.
    await waitFor(() => {
      const view = body.getBoundingClientRect()
      expect(day.getBoundingClientRect().top).toBeGreaterThanOrEqual(view.top)
      expect(words.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        view.bottom,
      )
    })
  },
}

/** Ask the other person to cancel; they must accept first. */
export const Cancel: Story = {
  render: (args) => <OrderCancelDialog {...args} />,
  play: async ({ canvasElement }) => {
    const dialog = within(
      await page(canvasElement).findByRole('dialog', {
        name: 'Ask to cancel this booking?',
      }),
    )
    await dialog.findByText(
      'Jordan needs to accept before the booking is cancelled.',
    )
  },
}

/**
 * A booked task its worker can act on. Its own ids: the meta's decorator
 * seeds the same story cache with the default task and order after this
 * story's does, and would overwrite them.
 */
const CANCEL_OWN_TASK_ID = 'task-cancel-own'
const bookedTask = storyTaskDetail({
  id: CANCEL_OWN_TASK_ID,
  status: TaskStatus.Awarded,
  quotes: [storyTaskQuote({ status: QuoteStatus.Accepted })],
})

/** Until 24 hours before the start (BE-125): the booking can be ended on your own. */
const cancelOnOwnOrder = storyTaskOrder({
  id: 'order-cancel-own',
  taskId: CANCEL_OWN_TASK_ID,
  bookedStart: '2030-06-10T09:00:00.000Z',
  bookedEnd: '2030-06-10T11:00:00.000Z',
  oneSidedCancelUntil: '2030-06-09T09:00:00.000Z',
})

/**
 * Cancel on your own (until 24 hours before the start, BE-125): a warning
 * that it ends the booking for both and cannot be undone, then Cancel
 * booking. Nobody has to accept.
 */
export const CancelOnOwn: Story = {
  decorators: [
    withTaskDetailStory({
      viewer: 'worker',
      task: bookedTask,
      order: cancelOnOwnOrder,
    }),
  ],
  render: (args) => <OrderCancelDialog {...args} />,
  play: async ({ canvasElement }) => {
    await expectSentenceConfirm(
      await openDialog(canvasElement, 'Cancel this booking?'),
      'This ends the booking for you and Jordan, and it can’t be undone. Jordan is told straight away.',
      'Cancel booking',
    )
  },
}

/** Phone: the same warning and gaps. */
export const CancelOnOwnPhone: Story = {
  ...phone390,
  decorators: [
    withTaskDetailStory({
      viewer: 'worker',
      task: bookedTask,
      order: cancelOnOwnOrder,
    }),
  ],
  render: (args) => <OrderCancelDialog {...args} />,
  play: async ({ canvasElement }) => {
    expectPhoneWidth(canvasElement)
    await expectSentenceConfirm(
      await openDialog(canvasElement, 'Cancel this booking?'),
      'This ends the booking for you and Jordan, and it can’t be undone. Jordan is told straight away.',
      'Cancel booking',
    )
  },
}

/** An order action the API refuses is said in the dialog, not in a pop-up. */
export const CancelRefused: Story = {
  decorators: [
    withTaskDetailStory({
      viewer: 'customer',
      order,
      responses: {
        RequestOrderCancellation: {
          kind: 'graphqlError',
          code: 'TASK_SUSPENDED',
        },
      },
    }),
  ],
  render: (args) => (
    <>
      <OrderCancelDialog {...args} />
      <AppToastHost />
    </>
  ),
  play: async ({ canvasElement }) => {
    // The story before may have left its reason behind as a pop-up.
    appToaster.remove()
    const dialog = within(
      await page(canvasElement).findByRole('dialog', {
        name: 'Ask to cancel this booking?',
      }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Ask to cancel' }))
    const reason = 'This task is suspended, so it can’t be changed.'
    await expect(await dialog.findByRole('alert')).toHaveTextContent(reason)
    await expect(page(canvasElement).getAllByText(reason)).toHaveLength(1)
  },
}

/**
 * They asked to move the booking: propose other times instead. They replace
 * theirs (BE-125); there is no rejecting a reschedule.
 */
export const CounterPropose: Story = {
  args: { counter: true },
  play: async ({ canvasElement }) => {
    const dialog = within(
      await page(canvasElement).findByRole('dialog', {
        name: 'Propose other times',
      }),
    )
    await dialog.findByText(
      'Offer one or two times. They replace Jordan’s request, and Jordan picks one.',
    )
    await dialog.findByRole('button', { name: 'Send request' })
  },
}

/** Closed: nothing is on screen. */
export const Closed: Story = {
  args: { open: false },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement)
    await new Promise((resolve) => setTimeout(resolve, 100))
    if (body.queryByRole('dialog')) {
      throw new Error('A dialog is open while the story is closed')
    }
  },
}

/**
 * Form spacing (FE-481, wiki Foundations-Form-Spacing), read between visible
 * edges. The sentence is the Modal description (8 under the title) and the
 * picker is the body: the first time 24 under the description, the Add button
 * 20 under it, the last block 20 above the buttons. One time has no box and no
 * heading (Ryan 22 Dec 2026): its days are 20 above the fields, and each field
 * is 48 tall with its label 8 above.
 */
async function expectRescheduleSpacing(
  canvasElement: HTMLElement,
  layout: 'side by side' | 'stacked',
) {
  const { dialog, title, description, body } = await openDialog(
    canvasElement,
    'Propose new times',
  )
  const picker = bodyColumn(body)
  const time = timeOf(picker, 1)
  const { strip, pair, start, duration } = partsOf(time)

  await expect(dialog).toHaveAccessibleDescription(
    'Offer one or two times. Jordan picks one, or proposes others. Until then the booking stays as it is.',
  )
  await expect(gapBelow(title, description as HTMLElement)).toBe(
    formSpace.titleToSubtitle,
  )
  await expect(gapBelow(description as HTMLElement, time)).toBe(
    formSpace.headerToBody,
  )
  await expect(within(time).queryByText('Time 1')).toBeNull()
  // The strip's scroller is 4 past its days on every side, room for the focus
  // ring; the days are measured.
  const days = strip.querySelector('[aria-pressed]') as HTMLElement
  await expect(gapBelow(days, pair)).toBe(formSpace.fieldGap + 4)
  await expectField(start)
  await expectField(duration)
  if (layout === 'side by side') {
    await expect(gapBeside(start, duration)).toBe(formSpace.inlineGap)
  } else {
    await expect(gapBelow(start, duration)).toBe(formSpace.fieldGap)
  }
  await expect(picker.lastElementChild).toHaveTextContent('Add another time')
  await expect(gapsBetweenChildren(picker)).toEqual([formSpace.fieldGap])
  await scrollToEnd(body)
  await expect(gapBelow(picker, barButton(dialog, 'Send request'))).toBeCloseTo(
    formSpace.bodyToAction,
    0,
  )
  expectNoHorizontalOverflow(body)
}

/** Desktop (the large dialog): the fields sit side by side, 12 apart. */
export const RescheduleSpacing: Story = {
  play: ({ canvasElement }) =>
    expectRescheduleSpacing(canvasElement, 'side by side'),
}

/** Phone: with no box round a time, both fields still fit on one line. */
export const RescheduleSpacingPhone: Story = {
  ...phone390,
  play: async ({ canvasElement }) => {
    expectPhoneWidth(canvasElement)
    await expectRescheduleSpacing(canvasElement, 'side by side')
  },
}

/** The smallest phones: too narrow for both fields, so they stack 20 apart. */
export const RescheduleSpacingSmallPhone: Story = {
  ...viewportAt(320, 640),
  play: ({ canvasElement }) =>
    expectRescheduleSpacing(canvasElement, 'stacked'),
}

/**
 * With no day picked a time's error sits 4 under its days, and the body still
 * ends 20 above the buttons.
 */
export const RescheduleErrorSpacing: Story = {
  play: async ({ canvasElement }) => {
    const { dialog, body } = await openDialog(
      canvasElement,
      'Propose new times',
    )
    await userEvent.click(barButton(dialog, 'Send request'))
    const error = await within(dialog).findByText(
      'Pick a day and a start time.',
    )
    const { strip, pair } = partsOf(timeOf(bodyColumn(body), 1))
    const day = strip.querySelector('[aria-pressed]') as HTMLElement

    await expect(gapBelow(day, error)).toBe(formSpace.controlToHelper)
    await expect(gapBelow(error, pair)).toBe(formSpace.fieldGap)
    await scrollToEnd(body)
    await expect(
      gapBelow(bodyColumn(body), barButton(dialog, 'Send request')),
    ).toBeCloseTo(formSpace.bodyToAction, 0)
  },
}

/** Ask to cancel: the one sentence is the description, 8 under the title; the buttons are 24 under it. */
export const CancelSpacing: Story = {
  render: (args) => <OrderCancelDialog {...args} />,
  play: async ({ canvasElement }) => {
    await expectSentenceConfirm(
      await openDialog(canvasElement, 'Ask to cancel this booking?'),
      'Jordan needs to accept before the booking is cancelled.',
      'Ask to cancel',
    )
  },
}

/** Phone: the same gaps. */
export const CancelSpacingPhone: Story = {
  ...phone390,
  render: (args) => <OrderCancelDialog {...args} />,
  play: async ({ canvasElement }) => {
    expectPhoneWidth(canvasElement)
    await expectSentenceConfirm(
      await openDialog(canvasElement, 'Ask to cancel this booking?'),
      'Jordan needs to accept before the booking is cancelled.',
      'Ask to cancel',
    )
  },
}
