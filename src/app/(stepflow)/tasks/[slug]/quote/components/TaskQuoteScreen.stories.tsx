import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { stepFlowRulesAt } from '@/app/(stepflow)/stepFlowPageRules.testing'
import { Button } from '@ui'

import bag from '../i11n.json'
import { TaskQuoteScreen } from './TaskQuoteScreen'
import {
  QUOTE_STORY_MESSAGE,
  QUOTE_ZH_HK,
  STORY_BACK_TO_TASK,
  findPriceField,
  quoteStorySlots,
  quoteStoryTask,
  typeQuotePrice,
  withQuoteStory,
  withQuoteZhHk,
} from './taskQuoteStoryFixtures'

/**
 * Send a quote: the price, the times and a message on one screen, and one
 * green button that says what it sends (Ryan 22 Dec 2026).
 */
const meta = {
  title: 'Quote flow/TaskQuoteScreen',
  component: TaskQuoteScreen,
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    backToTask: STORY_BACK_TO_TASK,
  },
} satisfies Meta<typeof TaskQuoteScreen>

export default meta
type Story = StoryObj<typeof meta>

/** A worker on an open task, with an empty form. */
const emptyForm = [withQuoteStory()]

/** The same worker with two valid times already entered. */
const withTimes = [withQuoteStory({}, { form: { slots: quoteStorySlots() } })]

/** Everything but the price: a message and two times. */
const filledForm = [
  withQuoteStory(
    {},
    { form: { message: QUOTE_STORY_MESSAGE, slots: quoteStorySlots() } },
  ),
]

const press = async (canvasElement: HTMLElement, name: string | RegExp) =>
  userEvent.click(
    await within(canvasElement).findByRole(
      'button',
      { name },
      { timeout: 3000 },
    ),
  )

/** Empty, with the task beside it on desktop. */
export const Default: Story = { decorators: emptyForm }

/** Typing a price: the line under it and the button both say where it stands. */
export const PriceTyped: Story = {
  decorators: emptyForm,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await typeQuotePrice(canvasElement, '85')
    await expect(await findPriceField(canvasElement)).toHaveValue('£85')
    await expect(canvas.getByText('£35 under their £120 budget')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Send £85 quote' }),
    ).toBeVisible()
  },
}

/** Plus starts at the customer's budget, then moves by £5; minus comes back. */
export const PriceStepped: Story = {
  decorators: emptyForm,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await press(canvasElement, '£5 more')
    await expect(canvas.getByText('Matches their £120 budget')).toBeVisible()
    await press(canvasElement, '£5 more')
    await expect(canvas.getByText('£5 over their £120 budget')).toBeVisible()
    await press(canvasElement, '£5 less')
    await press(canvasElement, '£5 less')
    await expect(
      canvas.getByRole('button', { name: 'Send £115 quote' }),
    ).toBeVisible()
  },
}

/** Send with nothing entered: both fields say what they need, the price first. */
export const NothingEntered: Story = {
  decorators: emptyForm,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await press(canvasElement, 'Send quote')
    await expect(
      await canvas.findByText('Enter a valid total price.'),
    ).toBeVisible()
    await expect(canvas.getByText('Pick a day and a start time.')).toBeVisible()
    const price = await findPriceField(canvasElement)
    await expect(price).toHaveFocus()
    await expect(price).toHaveAccessibleDescription(
      /Enter a valid total price\./,
    )
  },
}

/** A price and no time: the focus goes to the days. */
export const TimeMissing: Story = {
  decorators: emptyForm,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await typeQuotePrice(canvasElement)
    await press(canvasElement, 'Send £85 quote')
    await expect(canvas.queryByText('Enter a valid total price.')).toBeNull()
    const days = canvasElement.querySelectorAll('[aria-pressed]')
    await waitFor(() => expect(days[0]).toHaveFocus())
  },
}

/** Add a message slides the field open, ready to type in. */
export const AddsMessage: Story = {
  decorators: emptyForm,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await press(canvasElement, 'Add a message')
    const message = await canvas.findByRole('textbox', {
      name: 'Message to customer',
    })
    await expect(message).toHaveFocus()
    await expect(message).toHaveAccessibleDescription(
      '0/250 Don’t include your name or contact details.',
    )
    await expect(
      canvas.queryByRole('button', { name: 'Add a message' }),
    ).toBeNull()
    // Emptied again, it stays open.
    await userEvent.type(message, 'Hi')
    await userEvent.clear(message)
    await expect(message).toHaveFocus()
  },
}

/** Everything entered: "Send £85 quote" is all that is left to press. */
export const Filled: Story = {
  decorators: filledForm,
  play: ({ canvasElement }) => typeQuotePrice(canvasElement),
}

/** Send pressed: the button waits, and can't be pressed twice. */
export const Sending: Story = {
  decorators: filledForm,
  play: async ({ canvasElement }) => {
    await typeQuotePrice(canvasElement)
    await press(canvasElement, 'Send £85 quote')
    // A loading Chakra button hides its label and sets data-loading.
    await waitFor(
      () =>
        expect(
          canvasElement.querySelector('button[data-loading]'),
        ).not.toBeNull(),
      { timeout: 3000 },
    )
  },
}

/** The network failed: it says so above the button, and nothing is lost. */
export const SendFailed: Story = {
  decorators: [
    withQuoteStory(
      { responses: { AddQuote: { kind: 'networkError' } } },
      { form: { message: QUOTE_STORY_MESSAGE, slots: quoteStorySlots() } },
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await typeQuotePrice(canvasElement)
    await press(canvasElement, 'Send £85 quote')
    const alert = await canvas.findByText(
      'We couldn’t send your quote. What you entered is still here. Try again.',
      undefined,
      { timeout: 3000 },
    )
    const button = canvas.getByRole('button', { name: 'Send £85 quote' })
    await waitFor(() =>
      expect(alert.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        button.getBoundingClientRect().top,
      ),
    )
    await expect(
      canvas.getByRole('textbox', { name: 'Message to customer' }),
    ).toHaveValue(QUOTE_STORY_MESSAGE)
  },
}

/** Checks still to finish: the reason comes with the link that puts it right. */
export const ChecksNeeded: Story = {
  decorators: [
    withQuoteStory(
      {
        responses: {
          AddQuote: {
            kind: 'graphqlError',
            code: 'WORKER_VERIFICATION_REQUIRED',
          },
        },
      },
      { form: { slots: quoteStorySlots() } },
    ),
  ],
  play: async ({ canvasElement }) => {
    await typeQuotePrice(canvasElement)
    await press(canvasElement, 'Send £85 quote')
    await expect(
      await within(canvasElement).findByRole(
        'link',
        { name: 'Finish your checks' },
        { timeout: 3000 },
      ),
    ).toHaveAttribute('href', '/worker/setup?checks=1')
  },
}

/** Close with something entered asks first; "Keep editing" keeps it all. */
export const CloseAsks: Story = {
  decorators: withTimes,
  play: async ({ canvasElement }) => {
    await typeQuotePrice(canvasElement)
    await userEvent.click(
      within(canvasElement).getByRole('link', { name: 'Close quote' }),
    )
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole(
      'dialog',
      { name: 'Discard your quote?' },
      { timeout: 5000 },
    )
    await expect(dialog).toHaveAccessibleDescription(
      'Your price, times and message won’t be saved.',
    )
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Keep editing' }),
    )
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(await findPriceField(canvasElement)).toHaveValue('£85')
  },
}

/** Updating a sent quote: its price is there, "Update quote", and Withdraw. */
export const UpdatingQuote: Story = {
  args: {
    sentPounds: '61.50',
    footer: (
      <Button type="button" variant="ghost" alignSelf="flex-start" px={0}>
        Withdraw quote
      </Button>
    ),
  },
  decorators: filledForm,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await findPriceField(canvasElement)).toHaveValue('£61.50')
    await expect(canvas.getByText('Update your quote')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Update quote' }),
    ).toBeVisible()
  },
}

/** Phones: the task on top, then the form, with Send in reach of a thumb. */
export const Mobile: Story = {
  decorators: emptyForm,
  globals: { viewport: { value: 'mobile1' } },
}

/** Phones, everything entered. */
export const MobileFilled: Story = {
  decorators: filledForm,
  globals: { viewport: { value: 'mobile1' } },
  play: ({ canvasElement }) => typeQuotePrice(canvasElement),
}

/** zh-HK: the heading, the line under the price, and the button. */
export const ZhHk: Story = {
  parameters: QUOTE_ZH_HK,
  decorators: [...emptyForm, withQuoteZhHk],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: '你的價錢' }),
    ).toBeVisible()
    await expect(canvas.getByText(/^顧客預算：£\d/)).toBeVisible()
    await press(canvasElement, '傳送報價')
    await expect(await canvas.findByText('請輸入有效的總價錢。')).toBeVisible()
    await typeQuotePrice(canvasElement, '85', bag.zh_hk)
    await expect(canvas.getByText('比顧客的 £120 預算低 £35')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: '傳送 £85 報價' }),
    ).toBeVisible()
    await expect(
      canvas.getByText(
        '傳送後，任何人都可以看到你的價錢、時間和留言。只有顧客會看到你的名字和個人檔案。',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: '服務條款' }),
    ).toHaveAttribute('href', '/zh-hk/terms')
  },
}

/** An open budget: nothing to compare with, so it asks for their price. */
export const OpenBudget: Story = {
  decorators: [withQuoteStory({ task: quoteStoryTask({ budget: null }) })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await typeQuotePrice(canvasElement)
    await expect(canvas.getByText(/^Open budget:/)).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Send £85 quote' }),
    ).toBeVisible()
  },
}

/**
 * Page layout (R2, R3): the flow header on the logo line, the form a 720 column
 * left-aligned on it below lg, and the task rail and the panel filling the
 * container from lg.
 */
export const Rules390: Story = {
  decorators: emptyForm,
  ...stepFlowRulesAt(390, 'Send quote'),
}

export const Rules820: Story = {
  decorators: emptyForm,
  ...stepFlowRulesAt(820, 'Send quote'),
}

export const Rules1024: Story = {
  decorators: emptyForm,
  ...stepFlowRulesAt(1024, 'Send quote'),
}

export const Rules1366: Story = {
  decorators: emptyForm,
  ...stepFlowRulesAt(1366, 'Send quote'),
}

export const Rules1920: Story = {
  decorators: emptyForm,
  ...stepFlowRulesAt(1920, 'Send quote'),
}
