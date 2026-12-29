import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { getRouter } from '@storybook/nextjs-vite/navigation.mock'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { stubSession } from '@/app/(marketing)/[locale]/pricing/components/pricingStoryFixtures'
import messages from '@/app/(marketing)/i11n.json'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { HeroTaskCta } from './HeroTaskCta'

const hero = messages.en.landing.hero
const postTask = messages.en.common.ctas.postTask

/** `text.subtle`, `border.strong`, `border.focus` and green 400, resolved. */
const TEXT_SUBTLE = 'rgb(107, 107, 116)'
const BORDER_STRONG = 'rgb(212, 212, 216)'
const BORDER_FOCUS = 'rgb(2, 165, 103)'
const GREEN_400 = 'rgb(0, 220, 130)'

/** The pill: the bordered shell around the field and the Post a task button. */
function getPill(canvasElement: HTMLElement) {
  const pill = canvasElement.querySelector<HTMLElement>('[data-hero-task-pill]')
  if (!pill) throw new Error('The task field has no pill around it')
  return pill
}

/** The placeholder shows whole: its text is no wider than the field's room. */
async function expectWholePlaceholder(canvasElement: HTMLElement) {
  const input = within(canvasElement).getByRole<HTMLInputElement>('textbox')
  const style = getComputedStyle(input)
  const context = document.createElement('canvas').getContext('2d')
  if (!context) throw new Error('No canvas to measure with')
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const room =
    input.clientWidth -
    Number.parseFloat(style.paddingLeft) -
    Number.parseFloat(style.paddingRight)
  await expect(
    context.measureText(input.placeholder).width,
  ).toBeLessThanOrEqual(room)
}

const meta = {
  title: 'Marketing/Landing/HeroTaskCta',
  component: HeroTaskCta,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
  },
  args: {
    placeholder: hero.taskPlaceholder,
    submitLabel: postTask,
    ariaLabel: hero.taskAriaLabel,
  },
} satisfies Meta<typeof HeroTaskCta>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Empty: one 52px pill with a 1px `border.strong` hairline, the `text.subtle`
 * placeholder and the green Post a task pill inside it (the hero's one green
 * fill).
 */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const pill = getPill(canvasElement)
    await expect(pill.getBoundingClientRect().height).toBe(52)
    const pillStyle = getComputedStyle(pill)
    await expect(pillStyle.borderTopWidth).toBe('1px')
    await expect(pillStyle.borderTopColor).toBe(BORDER_STRONG)
    await expect(
      Number.parseFloat(pillStyle.borderTopLeftRadius),
    ).toBeGreaterThan(26)
    const input = canvas.getByRole('textbox')
    await expect(getComputedStyle(input, '::placeholder').color).toBe(
      TEXT_SUBTLE,
    )
    const submit = canvas.getByRole('button', { name: postTask })
    await expect(pill).toContainElement(submit)
    await expect(getComputedStyle(submit).backgroundColor).toBe(GREEN_400)
    // The header's Get started yields to this pill, not to the hero around it.
    await expect(submit).toHaveAttribute('data-page-green-action', '')
  },
}

/** Focused: the pill's border and ring step to green 600 (`border.focus`). */
export const Focused: Story = {
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox')
    await userEvent.click(input)
    await expect(input).toHaveFocus()
    await waitFor(() =>
      expect(getComputedStyle(getPill(canvasElement)).borderTopColor).toBe(
        BORDER_FOCUS,
      ),
    )
  },
}

/** Typed: the text is what Post a task starts with, as the task's title. */
export const Typed: Story = {
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox')
    await userEvent.type(input, 'Help moving two boxes')
    await expect(input).toHaveValue('Help moving two boxes')
  },
}

/**
 * Phone width (320): the field is the pill by itself, without the pencil, and
 * Post a task runs full width on its own row under it, so the placeholder is
 * not cut.
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await document.fonts.ready
    const canvas = within(canvasElement)
    const field = canvas.getByRole('textbox').parentElement as HTMLElement
    await expect(field.getBoundingClientRect().height).toBe(52)
    await expect(getComputedStyle(field).borderTopColor).toBe(BORDER_STRONG)
    await expect(getComputedStyle(getPill(canvasElement)).borderTopWidth).toBe(
      '0px',
    )
    const submit = canvas.getByRole('button', { name: postTask })
    const box = submit.getBoundingClientRect()
    await expect(box.top).toBeGreaterThanOrEqual(
      field.getBoundingClientRect().bottom,
    )
    await expect(box.width).toBe(field.getBoundingClientRect().width)
    await expect(submit).toHaveAttribute('data-page-green-action', '')
    await expectWholePlaceholder(canvasElement)
    await expectClearOfTheEnds(canvasElement, 'both')
  },
}

/** With no pencil in front, the words start 16 in, clear of the round end. */
async function expectClearOfTheEnds(
  canvasElement: HTMLElement,
  ends: 'start' | 'both',
) {
  const input = within(canvasElement).getByRole('textbox')
  const { paddingLeft, paddingRight } = getComputedStyle(input)
  await expect(paddingLeft).toBe('16px')
  await expect(paddingRight).toBe(ends === 'both' ? '16px' : '0px')
}

/** One 52px pill with the button inside, the placeholder whole, the pencil or not. */
async function expectOnePill(canvasElement: HTMLElement, pencilShows: boolean) {
  await document.fonts.ready
  const pill = getPill(canvasElement)
  await expect(pill.getBoundingClientRect().height).toBe(52)
  const submit = within(canvasElement).getByRole('button', { name: postTask })
  await expect(submit.getBoundingClientRect().right).toBeLessThanOrEqual(
    pill.getBoundingClientRect().right,
  )
  const pencil = pill.querySelector('[data-hero-task-pencil]') as Element
  await expect(getComputedStyle(pencil).display).toBe(
    pencilShows ? 'flex' : 'none',
  )
  await expectWholePlaceholder(canvasElement)
}

/** A 390 phone: the pencil, the placeholder and the button share the pill. */
export const Phone: Story = {
  ...viewportAt(390),
  decorators: [
    (Story) => (
      // The window less its two gutters.
      <Box maxW="357px">
        <Story />
      </Box>
    ),
  ],
  play: ({ canvasElement }) => expectOnePill(canvasElement, true),
}

/** A 375 phone: the pencil gives its room to the placeholder. */
export const SmallPhone: Story = {
  ...viewportAt(375),
  decorators: [
    (Story) => (
      <Box maxW="342px">
        <Story />
      </Box>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expectOnePill(canvasElement, false)
    await expectClearOfTheEnds(canvasElement, 'start')
  },
}

/** Traditional Chinese copy (zh_hk bag) in the same bar. */
export const TraditionalChinese: Story = {
  args: {
    placeholder: messages.zh_hk.landing.hero.taskPlaceholder,
    submitLabel: messages.zh_hk.common.ctas.postTask,
    ariaLabel: messages.zh_hk.landing.hero.taskAriaLabel,
  },
}

/**
 * Submitting goes to sign-up, then on to Post a task with the typed text as
 * the title (the title rides inside `next`, encoded once more).
 */
export const SubmitsToPostTask: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.type(
      canvas.getByRole('textbox', { name: hero.taskAriaLabel }),
      'Fix a leaking tap{Enter}',
    )
    await expect(getRouter().push).toHaveBeenCalledWith(
      '/register?next=%2Ftasks%2Fcreate%3Ftitle%3DFix%2Ba%2Bleaking%2Btap',
    )
  },
}

/** With a session there is no sign-up: straight to Post a task, title and all. */
export const SubmitsSignedIn: Story = {
  beforeEach: () => stubSession('storybook-token', null),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.type(
      canvas.getByRole('textbox', { name: hero.taskAriaLabel }),
      'Fix a leaking tap{Enter}',
    )
    await expect(getRouter().push).toHaveBeenCalledWith(
      '/tasks/create?title=Fix+a+leaking+tap',
    )
  },
}

/** Submitting empty goes to sign-up, then Post a task with no title. */
export const SubmitsEmpty: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: postTask }))
    await expect(getRouter().push).toHaveBeenCalledWith(
      '/register?next=%2Ftasks%2Fcreate',
    )
  },
}
