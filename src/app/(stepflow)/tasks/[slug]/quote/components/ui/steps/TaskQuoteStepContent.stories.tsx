import { Currency, TaskBudgetUnit, TaskPaymentMethod } from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, waitFor, within } from 'storybook/test'

import {
  expectGaps,
  expectLineUnder,
  fieldByLabel,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import { formSpace } from '@/theme/styles'
import { gapBelow } from '@/ui/FormField/formGap.testing'
import { expectField } from '@/ui/Modal/taskDialogSpacing.testing'

import {
  QUOTE_STORY_MESSAGE,
  QUOTE_ZH_HK,
  findPriceField,
  quoteStorySlots,
  quoteStoryTask,
  withQuoteStory,
  withQuoteZhHk,
} from '../../taskQuoteStoryFixtures'
import { TaskQuoteStepContent } from './TaskQuoteStepContent'

type StepContentProps = Parameters<typeof TaskQuoteStepContent>[0]

/** Keeps the price in state, as the screen does, so the story is live. */
function StepContentDemo(props: StepContentProps) {
  const [pounds, setPounds] = useState(props.poundsInput)
  return (
    <TaskQuoteStepContent
      {...props}
      poundsInput={pounds}
      onPoundsInputChange={setPounds}
    />
  )
}

/** The fields of a quote: the price, the times and a message. */
const meta = {
  title: 'Quote flow/TaskQuoteStepContent',
  component: StepContentDemo,
  parameters: {
    layout: 'padded',
  },
  args: {
    poundsInput: '',
    onPoundsInputChange: () => {},
  },
} satisfies Meta<typeof StepContentDemo>

export default meta
type Story = StoryObj<typeof meta>

const form = { message: QUOTE_STORY_MESSAGE, slots: quoteStorySlots() }

/** The worker on an open task with a posted budget, and a seeded quote form. */
const step = (
  taskOverrides: Parameters<typeof quoteStoryTask>[0] = {},
  seed: Partial<typeof form> = {},
) => [
  withQuoteStory(
    { task: quoteStoryTask(taskOverrides) },
    { form: seed, maxWidth: '520px' },
  ),
]

/** Empty: the customer's budget under the figure, one time to fill in. */
export const Empty: Story = {
  decorators: step(),
  play: async ({ canvasElement }) => {
    await expect(
      await findPriceField(canvasElement),
    ).toHaveAccessibleDescription(
      'Customer budget: £120. Enter the total price you’d like to charge.',
    )
  },
}

/** Everything entered. */
export const Filled: Story = {
  args: { poundsInput: '85' },
  decorators: step({}, form),
}

/** Under the budget. */
export const UnderBudget: Story = {
  args: { poundsInput: '61.50' },
  decorators: step(),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('£58.50 under their £120 budget'),
    ).toBeVisible()
  },
}

/** Over the budget: said plainly, not as an error. */
export const OverBudget: Story = {
  args: { poundsInput: '1,500' },
  decorators: step(),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('£1,380 over their £120 budget'),
    ).toBeVisible()
  },
}

/** No budget on the task: the line asks for their price. */
export const OpenBudget: Story = { decorators: step({ budget: null }) }

/** A budget by the hour is not compared with a total. */
export const HourlyBudget: Story = {
  args: { poundsInput: '85' },
  decorators: step({
    budget: {
      amount: 30,
      currency: Currency.Gbp,
      unit: TaskBudgetUnit.PerHour,
    },
    paymentMethods: [TaskPaymentMethod.Cash],
  }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(/^Customer budget: £30 an hour/),
    ).toBeVisible()
  },
}

/** Send pressed with nothing entered. */
export const Errors: Story = {
  args: { showErrors: true },
  decorators: step(),
}

/** A message at the 250 character limit: the counter is full. */
export const MessageAtLimit: Story = {
  args: { poundsInput: '85' },
  decorators: step({}, { message: 'I can help. '.repeat(21).slice(0, 250) }),
}

/** A message over the limit (sent from somewhere else) says so. */
export const MessageTooLong: Story = {
  args: { poundsInput: '85' },
  decorators: step({}, { message: 'I can help. '.repeat(24) }),
  play: async ({ canvasElement }) => {
    const error = await within(canvasElement).findByText(
      'Message must be 250 characters or fewer.',
    )
    // It slides open.
    await waitFor(() => expect(error).toBeVisible())
  },
}

/** zh-HK. */
export const ZhHk: Story = {
  parameters: QUOTE_ZH_HK,
  args: { poundsInput: '135' },
  decorators: [...step({}, form), withQuoteZhHk],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('比顧客的 £120 預算高 £15'),
    ).toBeVisible()
    // The message field slides open.
    await waitFor(() =>
      expect(canvas.getByText('請不要加入你的名字或聯絡資料。')).toBeVisible(),
    )
  },
}

/**
 * Form spacing (FE-481): the price, the times and the rest are sections 32
 * apart; the notes under the times are field groups, 20 apart; the line under
 * the figure is 4 below its rule.
 */
export const Spacing: Story = {
  args: { poundsInput: '85' },
  decorators: step({}, { slots: form.slots }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const price = await findPriceField(canvasElement)
    const field = price.closest('[role="group"]') as HTMLElement
    await expectLineUnder(
      price.parentElement as HTMLElement,
      field,
      /under their £120 budget/,
    )
    const times = canvas.getByRole('region', {
      name: 'When can you do the work?',
    })
    const notes = canvas.getByText(/By sending, you agree to/)
      .parentElement as HTMLElement
    await expect(gapBelow(field.parentElement as HTMLElement, times)).toBe(
      formSpace.sectionGap,
    )
    await expect(gapBelow(times, notes)).toBe(formSpace.sectionGap)
    await expectGaps([...notes.children], formSpace.fieldGap)
  },
}

/** The message field: its label 8 above it, the privacy line 4 under it. */
export const SpacingMessage: Story = {
  args: { poundsInput: '85' },
  decorators: step({}, { message: form.message }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const message = await canvas.findByRole('textbox', {
      name: 'Message to customer',
    })
    const field = fieldByLabel(canvasElement, 'Message to customer')
    // A textarea is as tall as its lines, so only its label is measured.
    await expectField(field, null)
    await expectLineUnder(
      message.parentElement as HTMLElement,
      field,
      'Don’t include your name or contact details.',
    )
  },
}
