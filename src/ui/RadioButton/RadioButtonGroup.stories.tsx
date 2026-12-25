import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'

import {
  desktop1280,
  expectChoiceGroup,
  phone390,
} from '@/app/(stepflow)/stepFlowSpacing.testing'

import {
  RadioButtonGroup,
  type RadioButtonGroupOption,
} from './RadioButtonGroup'

type Pay = 'cash' | 'bank' | 'card'

const options: RadioButtonGroupOption<Pay>[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank transfer' },
  {
    value: 'card',
    label: 'Card',
    disabled: true,
    disabledHint: 'Card payments are coming soon.',
  },
]

function Demo(props: { errorText?: string; columns?: number }) {
  const [value, setValue] = useState<Pay>('cash')
  return (
    <RadioButtonGroup
      label="How you’ll pay"
      helperText="You pay your worker directly."
      value={value}
      options={options}
      onChange={setValue}
      {...props}
    />
  )
}

/**
 * A labelled single choice of RadioButton rows: the selected row has the
 * dot and the tint, and screen readers hear "radio, checked".
 */
const meta = {
  title: 'UI/RadioButtonGroup',
  component: Demo,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

/** Picking a row checks it and unchecks the others; a disabled row says why. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const group = canvas.getByRole('radiogroup', { name: 'How you’ll pay' })
    await expect(group).toBeVisible()
    await userEvent.click(canvas.getByRole('radio', { name: 'Bank transfer' }))
    await expect(
      canvas.getByRole('radio', { name: 'Bank transfer' }),
    ).toHaveAttribute('aria-checked', 'true')
    await expect(canvas.getByRole('radio', { name: 'Cash' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    await expect(canvas.getByRole('radio', { name: 'Card' })).toBeDisabled()
    await expect(
      canvas.getByText('Card payments are coming soon.'),
    ).toBeVisible()
  },
}

/** An error under the rows, linked to the group. */
export const WithError: Story = {
  args: { errorText: 'Choose how you will pay.' },
  play: async ({ canvasElement }) => {
    const group = within(canvasElement).getByRole('radiogroup', {
      name: 'How you’ll pay',
    })
    await expect(group).toHaveAttribute('aria-invalid', 'true')
    // The error is the field error line (12 on 16, with a dot), announced when
    // it appears, and the group is described by it.
    const alert = within(canvasElement).getByRole('alert')
    await expect(alert).toHaveTextContent('Choose how you will pay.')
    await expect(getComputedStyle(alert).fontSize).toBe('12px')
    await expect(getComputedStyle(alert).lineHeight).toBe('16px')
    await expect(group).toHaveAccessibleDescription(/Choose how you will pay\./)
  },
}

/** One option per row. */
export const Stacked: Story = { args: { columns: 1 } }

/** Phones stack the rows whatever the column count. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
}

/**
 * Form spacing (FE-481): the label is 8 above the rows, the rows are 8 apart
 * (one under the other on a phone), and the helper, a disabled row's reason and
 * the error sit 4 under the rows and 4 apart, on the compact line height.
 */
export const Spacing: Story = {
  ...phone390,
  args: { errorText: 'Choose how you will pay.' },
  play: async ({ canvasElement }) => {
    await expectChoiceGroup(canvasElement, 'How you’ll pay', [
      'You pay your worker directly.',
      'Card payments are coming soon.',
      'Choose how you will pay.',
    ])
  },
}

/** From `sm` the rows sit side by side, still 8 apart. */
export const SpacingWide: Story = {
  ...desktop1280,
  play: async ({ canvasElement }) => {
    await expectChoiceGroup(canvasElement, 'How you’ll pay', [
      'You pay your worker directly.',
      'Card payments are coming soon.',
    ])
  },
}

/** Choices that sit across a row: how many is by the group's width. */
const DISTANCES = ['5', '10', '15', '25', '50'].map((miles) => ({
  value: miles,
  label: `${miles} miles`,
}))

/**
 * The group asks its own width, not the window's: a narrow panel on a wide
 * screen stacks, and a caller's steps add columns as the panel widens.
 */
export const ByItsOwnWidth: Story = {
  ...desktop1280,
  render: () => (
    <>
      {[288, 357, 600].map((width) => (
        <Box key={width} w={`${width}px`} mb={4}>
          <RadioButtonGroup
            label={`Distance at ${width}`}
            value="10"
            options={DISTANCES}
            onChange={() => {}}
            columns={{
              base: 2,
              wider: [
                { from: '22rem', columns: 3 },
                { from: '36.5rem', columns: 5 },
              ],
            }}
          />
        </Box>
      ))}
      <Box w="400px">
        <Demo />
      </Box>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const perRow = (name: string) => {
      const rows = [...canvas.getByRole('radiogroup', { name }).children]
      const top = rows[0]?.getBoundingClientRect().top
      return rows.filter((row) => row.getBoundingClientRect().top === top)
        .length
    }
    await expect(perRow('Distance at 288')).toBe(2)
    await expect(perRow('Distance at 357')).toBe(3)
    await expect(perRow('Distance at 600')).toBe(5)
    // A plain number of columns stacks under 28rem.
    await expect(perRow('How you’ll pay')).toBe(1)
    // One line each: a tile that wraps is taller than 44.
    for (const row of canvas.getAllByRole('radio', { name: /miles/ })) {
      await expect(row.getBoundingClientRect().height).toBe(44)
    }
  },
}
