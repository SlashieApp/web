import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'
import { formSpace } from '@/theme/styles'
import type { TimeSlotDraft } from '@/utils/timeSlots'

import { gapBelow, gapBeside } from '../FormField/formGap.testing'
import { expectField } from '../Modal/taskDialogSpacing.testing'
import { TimeSlotPicker, focusMissingTime } from './TimeSlotPicker'
import { partsOf, timeOf } from './timeSlotPicker.testing'

/** `YYYY-MM-DD`, `days` from today (stories stay valid as time passes). */
function inDays(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function Demo({
  initial,
  showErrors,
}: {
  initial: TimeSlotDraft[]
  showErrors?: boolean
}) {
  const [value, setValue] = useState(initial)
  return (
    <Box maxW="560px">
      <TimeSlotPicker
        value={value}
        onChange={setValue}
        showErrors={showErrors}
      />
    </Box>
  )
}

const meta = {
  title: 'UI/TimeSlotPicker',
  component: Demo,
  parameters: { layout: 'padded' },
  args: { initial: [] },
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

/** One empty slot; "Add another time" allows a second. */
export const Default: Story = {}

/** Two slots: the maximum, so Add is gone and each slot can be removed. */
export const TwoSlots: Story = {
  args: {
    initial: [
      { date: inDays(3), time: '09:00', durationMinutes: 120 },
      { date: inDays(30), time: '14:00', durationMinutes: null },
    ],
  },
}

/** After a submit attempt with a missing start time. */
export const WithErrors: Story = {
  args: {
    initial: [{ date: inDays(3), time: '', durationMinutes: null }],
    showErrors: true,
  },
}

/** One slot filled: day, start time and length chosen, Add still shown. */
export const OneSlotFilled: Story = {
  args: {
    initial: [{ date: inDays(5), time: '10:30', durationMinutes: 60 }],
  },
}

/** Far date: a day past eight weeks extends the day strip and scrolls to it. */
export const FarDateSelected: Story = {
  args: {
    initial: [{ date: inDays(120), time: '09:00', durationMinutes: 120 }],
  },
}

/** Error, past: a start that has already gone asks for a time in the future. */
export const ErrorPast: Story = {
  args: {
    initial: [{ date: inDays(-1), time: '09:00', durationMinutes: null }],
    showErrors: true,
  },
}

/** Error, too far: a start more than a year away asks for a closer time. */
export const ErrorTooFar: Story = {
  args: {
    initial: [{ date: inDays(400), time: '09:00', durationMinutes: null }],
    showErrors: true,
  },
}

/** Error, duplicate: the second slot repeats the first start time. */
export const ErrorDuplicate: Story = {
  args: {
    initial: [
      { date: inDays(3), time: '09:00', durationMinutes: 60 },
      { date: inDays(3), time: '09:00', durationMinutes: 60 },
    ],
    showErrors: true,
  },
}

/** Phone width: the day strip scrolls sideways and the fields wrap. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: {
    initial: [{ date: inDays(5), time: '10:30', durationMinutes: 60 }],
  },
}

/** Traditional Chinese copy and day names from the `/zh-hk` URL prefix. */
export const TraditionalChinese: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  args: {
    initial: [{ date: inDays(5), time: '10:30', durationMinutes: 60 }],
  },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('開始時間', undefined, {
        timeout: 3000,
      }),
    ).toBeVisible()
  },
}

/** One time is just its fields; the heading and remove come with the second. */
export const OneTimeHasNoHeading: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByText('Time 1')).toBeNull()
    await userEvent.click(
      canvas.getByRole('button', { name: 'Add another time' }),
    )
    await expect(canvas.getByText('Time 1')).toBeVisible()
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove: Time 2' }),
    )
    await expect(canvas.queryByText('Time 1')).toBeNull()
  },
}

/** The month is over its own days, once, and each day is 44 to tap. */
export const MonthsAboveDays: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const days = canvas.getAllByRole('button', { pressed: false })
    for (const day of days.slice(0, 40)) {
      const box = day.getBoundingClientRect()
      await expect(box.width).toBeGreaterThanOrEqual(44)
      await expect(box.height).toBeGreaterThanOrEqual(44)
    }
    // 56 days always reach a second month; no month is written twice.
    const months = [...canvasElement.querySelectorAll('p')]
      .map((label) => label.textContent ?? '')
      .filter((text) => /^[A-Z][a-z]+( \d{4})?$/.test(text))
    await expect(months.length).toBeGreaterThanOrEqual(2)
    await expect(new Set(months).size).toBe(months.length)
  },
}

/** What a form focuses when it can't be sent: the days first, then the start time. */
export const FocusesWhatIsMissing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const [today, , third] = canvas.getAllByRole('button', { pressed: false })
    await expect(focusMissingTime(canvasElement)).toBe(true)
    await expect(today).toHaveFocus()
    await userEvent.click(third as HTMLElement)
    await expect(focusMissingTime(canvasElement)).toBe(true)
    await expect(canvas.getByLabelText('Start time')).toHaveFocus()
    await userEvent.type(canvas.getByLabelText('Start time'), '09:00')
    await expect(focusMissingTime(canvasElement)).toBe(false)
  },
}

/**
 * Form spacing (FE-481, wiki Foundations-Form-Spacing), read between visible
 * edges: the day strip sits 20 above the fields, and Start time and How long
 * are FormFields (label 8 above, 48 tall) side by side 12 apart. A time's error
 * sits 4 under them.
 */
export const Spacing: Story = {
  args: {
    initial: [{ date: inDays(3), time: '', durationMinutes: null }],
    showErrors: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const { strip, pair, error, start, duration } = partsOf(
      timeOf(canvasElement, 1),
    )

    // The strip's scroller is 4 past its days on every side but the foot (8),
    // room for the focus ring and the scroll bar; the days are measured.
    const days = strip.querySelector('[aria-pressed]') as HTMLElement
    await expect(gapBelow(days, pair)).toBe(formSpace.fieldGap + 4)
    await expectField(start)
    await expectField(duration)
    // Side by side: 12 apart, level (labels on one line).
    await expect(gapBeside(start, duration)).toBe(formSpace.inlineGap)
    await expect(
      Math.abs(
        start.getBoundingClientRect().top -
          duration.getBoundingClientRect().top,
      ),
    ).toBeLessThan(0.5)
    await expect(error).toHaveTextContent('Pick a day and a start time.')
    await expect(gapBelow(pair, error as HTMLElement)).toBe(
      formSpace.controlToHelper,
    )
    // The shared error line under a control: 12 on a 16 line, medium, with a
    // dot, announced as it appears.
    const line = error as HTMLElement
    const style = getComputedStyle(line)
    await expect(style.fontSize).toBe('12px')
    await expect(style.lineHeight).toBe('16px')
    await expect(style.fontWeight).toBe('500')
    await expect(line.getBoundingClientRect().height).toBe(16)
    await expect(line).toHaveAttribute('role', 'alert')
    await expect(line.querySelector('[aria-hidden="true"]')).not.toBeNull()
  },
}

/** Too narrow for both, the fields stack and sit 20 apart, like any two fields. */
export const SpacingNarrow: Story = {
  args: { initial: [{ date: inDays(3), time: '10:30', durationMinutes: 60 }] },
  decorators: [
    (Story) => (
      <Box maxW="300px">
        <Story />
      </Box>
    ),
  ],
  play: async ({ canvasElement }) => {
    const { start, duration, error } = partsOf(timeOf(canvasElement, 1))

    await expect(gapBelow(start, duration)).toBe(formSpace.fieldGap)
    await expectField(start)
    await expectField(duration)
    await expect(error).toBeNull()
  },
}

/** Two times are two small sections, 32 apart, each under its own heading. */
export const SpacingTwoSlots: Story = {
  args: {
    initial: [
      { date: inDays(3), time: '09:00', durationMinutes: 120 },
      { date: inDays(30), time: '14:00', durationMinutes: null },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      gapBelow(timeOf(canvasElement, 1), timeOf(canvasElement, 2)),
    ).toBe(formSpace.sectionGap)
    await expect(
      canvas.queryByRole('button', { name: 'Add another time' }),
    ).toBeNull()
  },
}

/** One time: the Add button sits 20 under it. */
export const SpacingAddButton: Story = {
  args: { initial: [{ date: inDays(5), time: '10:30', durationMinutes: 60 }] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      gapBelow(
        timeOf(canvasElement, 1),
        canvas.getByRole('button', { name: 'Add another time' }),
      ),
    ).toBe(formSpace.fieldGap)
  },
}

/**
 * What is wrong with a time is said again on the control that needs changing:
 * the days while there is no day, then the start time (FE-749).
 */
export const ErrorBelongsToItsControl: Story = {
  args: { showErrors: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const reason = 'Pick a day and a start time.'
    const [today] = canvas.getAllByRole('button', { pressed: false })
    const start = canvas.getByLabelText('Start time')
    await expect(today).toHaveAccessibleDescription(reason)
    await expect(start).not.toHaveAccessibleDescription(reason)
    await userEvent.click(today as HTMLElement)
    await expect(today).not.toHaveAccessibleDescription(reason)
    await expect(start).toHaveAccessibleDescription(reason)
  },
}

/** Adding a second time goes on to its days: the Add button is gone by then. */
export const AddingATimeGoesToItsDays: Story = {
  args: { initial: [{ date: inDays(5), time: '10:30', durationMinutes: 60 }] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    canvas.getByRole('button', { name: 'Add another time' }).focus()
    await userEvent.keyboard('{Enter}')
    await expect(
      canvas.queryByRole('button', { name: 'Add another time' }),
    ).toBeNull()
    const { strip } = partsOf(timeOf(canvasElement, 2))
    await expect(strip.querySelector('[aria-pressed]')).toHaveFocus()
  },
}

/**
 * Removing the first of two times leaves the second as it was, its chosen day
 * still in view, and the focus on Add (FE-749).
 */
export const RemovingTheFirstTime: Story = {
  args: {
    initial: [
      { date: inDays(3), time: '09:00', durationMinutes: 120 },
      { date: inDays(30), time: '14:00', durationMinutes: null },
    ],
  },
  decorators: [
    (Story) => (
      <Box maxW="340px">
        <Story />
      </Box>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const chosenShows = async (n: number) => {
      const { strip } = partsOf(timeOf(canvasElement, n))
      const day = strip.querySelector('[aria-pressed="true"]') as HTMLElement
      const view = strip.getBoundingClientRect()
      const box = day.getBoundingClientRect()
      await expect(box.left).toBeGreaterThanOrEqual(view.left)
      await expect(box.right).toBeLessThanOrEqual(view.right)
    }
    await chosenShows(2)
    const second = timeOf(canvasElement, 2)
    canvas.getByRole('button', { name: 'Remove: Time 1' }).focus()
    await userEvent.keyboard('{Enter}')

    // The same block, now the only time.
    await expect(timeOf(canvasElement, 1)).toBe(second)
    await chosenShows(1)
    await expect(canvas.getByLabelText('Start time')).toHaveValue('14:00')
    await expect(
      canvas.getByRole('button', { name: 'Add another time' }),
    ).toHaveFocus()
  },
}
