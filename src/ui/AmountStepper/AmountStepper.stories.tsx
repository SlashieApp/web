import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, fn, userEvent, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'
import { formSpace } from '@/theme/styles'

import { FormField } from '../FormField/FormField'
import { gapBelow, heightOf } from '../FormField/formGap.testing'
import { AmountStepper } from './AmountStepper'

/**
 * SDL AmountStepper: an amount in pounds as one large figure to type in, with
 * a round minus and plus that move it by £5. Its name, helper and error come
 * from the `FormField` around it (`labelHidden` where the page's heading says
 * it, `messagesCentred` so the lines sit under the figure).
 */
const meta = {
  title: 'UI/AmountStepper',
  component: AmountStepper,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    value: { control: 'text' },
    startAt: { control: 'number' },
    placeholder: { control: 'text' },
    onChange: { control: false },
    ref: { control: false, table: { disable: true } },
  },
  args: { value: '85', onChange: fn() },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return (
      <Box maxW="420px">
        <FormField
          label="Your price"
          labelHidden
          helperText="£35 under their £120 budget"
          messagesCentred
        >
          <AmountStepper
            {...args}
            value={value}
            onChange={(next) => {
              setValue(next)
              args.onChange(next)
            }}
          />
        </FormField>
      </Box>
    )
  },
} satisfies Meta<typeof AmountStepper>

export default meta
type Story = StoryObj<typeof meta>

const field = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('textbox', { name: 'Your price' })

/** An amount: one large figure between its two buttons. */
export const Default: Story = {}

/** Nothing typed yet: "£0" in grey, and nothing to take away from. */
export const Empty: Story = {
  args: { value: '' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: '£5 less' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: '£5 more' })).toBeEnabled()
  },
}

/** Typing keeps digits, points and commas; the pound sign is part of the figure. */
export const Typing: Story = {
  args: { value: '' },
  play: async ({ args, canvasElement }) => {
    await userEvent.type(field(canvasElement), 'x61.50')
    await expect(field(canvasElement)).toHaveValue('£61.50')
    await expect(args.onChange).toHaveBeenLastCalledWith('61.50')
  },
}

/** The buttons move it by £5 and say the new amount to a screen reader. */
export const Stepping: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: '£5 more' }))
    await expect(field(canvasElement)).toHaveValue('£90')
    await expect(canvas.getByText('£90')).toHaveAttribute('aria-live', 'polite')
    await userEvent.click(canvas.getByRole('button', { name: '£5 less' }))
    await userEvent.click(canvas.getByRole('button', { name: '£5 less' }))
    await expect(field(canvasElement)).toHaveValue('£80')
  },
}

/** Plus on an empty field starts at `startAt` (the customer's budget). */
export const StartsAtBudget: Story = {
  args: { value: '', startAt: 120 },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '£5 more' }),
    )
    await expect(field(canvasElement)).toHaveValue('£120')
  },
}

/** At £5 there is nothing left to take away: minus is off. */
export const Lowest: Story = {
  args: { value: '5' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: '£5 less' }),
    ).toBeDisabled()
  },
}

/** A long amount on a narrow phone: the figure steps down and stays whole. */
export const LongAmount: Story = {
  args: { value: '12,500.50' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const input = field(canvasElement) as HTMLInputElement
    await expect(input.scrollWidth).toBeLessThanOrEqual(input.clientWidth)
    await expect(input.scrollHeight).toBeLessThanOrEqual(input.clientHeight + 1)
  },
}

/** Missing after Send: the rule turns red and the reason sits under it, centred. */
export const Invalid: Story = {
  args: { value: '' },
  render: (args) => (
    <Box maxW="420px">
      <FormField
        label="Your price"
        labelHidden
        errorText="Enter a valid total price."
        messagesCentred
      >
        <AmountStepper {...args} />
      </FormField>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    await expect(field(canvasElement)).toHaveAttribute('aria-invalid', 'true')
    await expect(field(canvasElement)).toHaveAccessibleDescription(
      'Enter a valid total price.',
    )
  },
}

/** Off while something else is on its way. */
export const Disabled: Story = {
  render: (args) => (
    <Box maxW="420px">
      <FormField label="Your price" labelHidden disabled>
        <AmountStepper {...args} />
      </FormField>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    await expect(field(canvasElement)).toBeDisabled()
    for (const button of within(canvasElement).getAllByRole('button')) {
      await expect(button).toBeDisabled()
    }
  },
}

/** Traditional Chinese: the buttons' names. */
export const TraditionalChinese: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: '加 £5' }),
    ).toBeVisible()
    await expect(canvas.getByRole('button', { name: '減 £5' })).toBeVisible()
  },
}

/**
 * The buttons are 48 round, level with the figure's middle; the figure keeps
 * its height whatever it says, and the line sits 4 under its rule.
 */
export const Spacing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const shell = field(canvasElement).parentElement as HTMLElement
    await expect(heightOf(shell)).toBe(72)
    for (const button of canvas.getAllByRole('button')) {
      await expect(heightOf(button)).toBe(formSpace.controlHeight)
    }
    await expect(
      gapBelow(shell, canvas.getByText('£35 under their £120 budget')),
    ).toBe(formSpace.controlToHelper)
  },
}
