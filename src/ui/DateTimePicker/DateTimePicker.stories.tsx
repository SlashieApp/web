import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'

import { FormField } from '../FormField'
import { DateTimePicker } from './DateTimePicker'

function Demo({
  withTime = false,
  initialDate = '',
  initialTime = '09:00',
}: {
  withTime?: boolean
  initialDate?: string
  initialTime?: string
}) {
  const [date, setDate] = useState(initialDate)
  const [time, setTime] = useState(initialTime)
  return (
    <FormField label={withTime ? 'Date' : 'Done by'} required>
      <DateTimePicker
        date={date}
        time={time}
        withTime={withTime}
        min="2026-06-01"
        onDateChange={setDate}
        onTimeChange={setTime}
      />
    </FormField>
  )
}

const meta = {
  title: 'UI/DateTimePicker',
  component: Demo,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

/** Closed: a field that opens the calendar. */
export const DateOnly: Story = {}

/** On a date and time: the modal also offers hour and minute. */
export const WithTime: Story = {
  args: { withTime: true, initialDate: '2026-06-14', initialTime: '09:00' },
}

/** Choosing a day writes it back to the field. */
export const PicksADay: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The button is named by its label, then its day or the prompt.
    const field = canvas.getByRole('button', { name: /^Done by/ })
    await expect(field).toHaveTextContent('Choose a date')
    await userEvent.click(field)
    const dialog = within(canvasElement.ownerDocument.body)
    await userEvent.click(await dialog.findByRole('button', { name: /14/ }))
    await userEvent.click(dialog.getByRole('button', { name: 'Done' }))
    await expect(field).toHaveTextContent(/14/)
  },
}

/**
 * A screen reader hears the label and then the value (FE-651): the prompt
 * while no day is chosen, the day once one is.
 */
export const AnnouncesItsValue: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = canvas.getByRole('button', { name: /^Done by/ })
    await expect(field).toHaveAccessibleName(/^Done by.*Choose a date$/)
    await userEvent.click(field)
    const dialog = within(canvasElement.ownerDocument.body)
    await userEvent.click(await dialog.findByRole('button', { name: /14/ }))
    await userEvent.click(dialog.getByRole('button', { name: 'Done' }))
    await expect(field).toHaveAccessibleName(/^Done by.*14 Jun 2026$/)
    // The label still opens the picker.
    await userEvent.click(canvas.getByText('Done by'))
    const picker = await dialog.findByRole('dialog', { name: 'Choose a date' })
    await waitFor(() => expect(picker).toBeVisible())
  },
}

/** On a date and time, the name carries the time too. */
export const AnnouncesDateAndTime: Story = {
  args: { withTime: true, initialDate: '2026-06-14', initialTime: '09:00' },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('button', { name: /^Date/ })
    await expect(field).toHaveAccessibleName(/^Date.*14 Jun 2026, 09:00$/)
  },
}

/** zh-HK: the prompt is announced in Chinese. */
export const AnnouncesItsValueZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/tasks/create' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('button', {
      name: /^Done by/,
    })
    await expect(field).toHaveAccessibleName(/選擇日期$/)
  },
}
