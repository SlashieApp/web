import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { TaskDetailSplitCta } from './TaskDetailSplitCta'

/** The main action with its context: a label and a value, then the button. */
const meta = {
  title: 'Task detail/Parts/TaskDetailSplitCta',
  component: TaskDetailSplitCta,
  parameters: { layout: 'padded' },
  args: {
    eyebrow: 'Budget',
    value: '£500',
    meta: 'Fixed price · Cash',
    action: { href: '#quote', label: 'Send a quote' },
  },
} satisfies Meta<typeof TaskDetailSplitCta>

export default meta
type Story = StoryObj<typeof meta>

/** The action navigates: a link beside the budget. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'Send a quote' })
  },
}

/** The action runs in place (for example, download the receipt): a button. */
export const ButtonAction: Story = {
  args: { action: { label: 'Get receipt', onClick: fn() } },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      await within(canvasElement).findByRole('button', { name: 'Get receipt' }),
    )
    await expect(args.action?.onClick).toHaveBeenCalledOnce()
  },
}

/** Information only: no button. */
export const NoAction: Story = {
  args: { action: undefined },
  play: async ({ canvasElement }) => {
    expect(within(canvasElement).queryByRole('link')).toBeNull()
  },
}

/** No meta line: just the label and the figure. */
export const NoMeta: Story = {
  args: { meta: undefined },
}

/** Contact details can be long: the meta line wraps rather than clips. */
export const LongMeta: Story = {
  args: {
    eyebrow: 'Your customer',
    value: 'Alex Chen',
    meta: '+44 7700 900123 · alexandra.chen.long.address@example-mail-provider.co.uk',
    action: { href: '/messages', label: 'Message' },
  },
  decorators: [
    (Story) => (
      <Box maxW="460px">
        <Story />
      </Box>
    ),
  ],
}

/**
 * Compact pin: stretches across the phone width. The card is the app's
 * (FE-684): 12px corners, 12 inside its edge, and a pill 36 tall in the middle
 * of its height that takes a 44 tall tap.
 */
export const FullWidth: Story = {
  args: { fullWidth: true },
  decorators: [
    (Story) => (
      <Box maxW="390px">
        <Story />
      </Box>
    ),
  ],
  play: async ({ canvasElement }) => {
    const button = await within(canvasElement).findByRole('link', {
      name: 'Send a quote',
    })
    const card = button.parentElement as HTMLElement
    const [pill, box] = [button, card].map((el) => el.getBoundingClientRect())
    await expect(getComputedStyle(card).borderRadius).toBe('12px')
    await expect(pill.height).toBe(36)
    // 12, and the card's 1px edge.
    await expect(box.right - pill.right).toBe(13)
    await expect(pill.top - box.top).toBeCloseTo(box.bottom - pill.bottom, 0)
    await expect(getComputedStyle(button, '::before').minHeight).toBe('44px')
  },
}

const NOTE = 'Alex Chen asked you to quote'

/**
 * Pinned on a phone held sideways the card drops its note line, to give the
 * page its height back. A screen reader still says it.
 */
export const SidewaysNoNoteLine: Story = {
  ...viewportAt(844, 390),
  args: { note: NOTE, fullWidth: true },
  play: async ({ canvasElement }) => {
    const note = await within(canvasElement).findByText(NOTE)
    await expect(note.getBoundingClientRect().height).toBe(1)
    await expect(getComputedStyle(note).display).not.toBe('none')
    await expect(getComputedStyle(note).visibility).toBe('visible')
  },
}

/** Upright, and beside the title on a desktop (flat), the note is a line. */
export const NoteLine: Story = {
  ...viewportAt(390, 844),
  args: { note: NOTE, fullWidth: true },
  play: async ({ canvasElement }) => {
    const note = await within(canvasElement).findByText(NOTE)
    await expect(note.getBoundingClientRect().height).toBeGreaterThan(12)
  },
}

/** The longest action on the smallest phone: the label ends in dots, never mid-word. */
export const LongActionSmallPhone: Story = {
  args: {
    eyebrow: 'Invoice disputed',
    value: '£92.50',
    meta: 'Alex Chen',
    action: { label: 'Send corrected invoice', onClick: fn() },
    fullWidth: true,
  },
  decorators: [
    (Story) => (
      <Box maxW="304px">
        <Story />
      </Box>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = await canvas.findByRole('button', {
      name: 'Send corrected invoice',
    })
    const card = button.parentElement as HTMLElement
    await expect(card.scrollWidth).toBe(card.clientWidth)
    // One line of 16.
    await expect(
      canvas.getByText('Invoice disputed').getBoundingClientRect().height,
    ).toBe(16)
  },
}
