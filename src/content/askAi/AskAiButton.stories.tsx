import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'

import { AskAiButton } from './AskAiButton'

const meta = {
  title: 'Ask AI/AskAiButton',
  component: AskAiButton,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: { view: 'askAi.ready', about: 'task', onOpen: fn() },
} satisfies Meta<typeof AskAiButton>

export default meta
type Story = StoryObj<typeof meta>

/** With Slashie Pro, on Create Task: it opens the panel. */
export const Ready: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: /Ask AI/ }),
    )
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

/** Without Slashie Pro: the Pro tag and a lock, as "Mark as urgent" has. */
export const Locked: Story = {
  args: { view: 'askAi.locked' },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: /Ask AI/ })
    await expect(button).toBeDisabled()
    await expect(within(button).getByLabelText('Slashie Pro')).toBeVisible()
    await expect(args.onOpen).not.toHaveBeenCalled()
  },
}

/** Above the message box of a conversation. */
export const InMessages: Story = { args: { about: 'thread' } }

/** Switched off in the API: nothing shows. */
export const Off: Story = {
  args: { view: 'askAi.off' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('button')).toBeNull()
  },
}

/** Traditional Chinese, on a phone. */
export const ZhHkPhone: Story = {
  args: { view: 'askAi.locked' },
  globals: { viewport: { value: 'mobile1' } },
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/tasks/create' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
}
