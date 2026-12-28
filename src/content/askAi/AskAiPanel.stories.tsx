import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'

import { AskAiPanel } from './AskAiPanel'
import type { AskAiDraft, AskAiReply } from './askAiChat'
import { useAskAi } from './useAskAi'

const REPLY: AskAiReply = {
  text: 'Here is a clearer title, and a description a worker can price from. Add when the leak started if you know.',
  drafts: [
    { field: 'title', text: 'Fix a leaking kitchen mixer tap' },
    {
      field: 'description',
      text: 'The cold side of my kitchen mixer tap drips all the time.\nThe tap is about 5 years old and the water can be turned off under the sink.\nPlease bring the washers you may need.',
    },
  ],
  suggestions: [
    'Make it shorter',
    'What photos should I add?',
    'Add a question',
  ],
}

const MESSAGE_REPLY: AskAiReply = {
  text: 'You could agree to the time and ask what they need from you.',
  drafts: [
    {
      field: 'message',
      text: 'Saturday morning works for me. Is there anything I should clear from under the sink before you come?',
    },
  ],
  suggestions: ['Make it friendlier', 'Ask about the price'],
}

type Answer = 'reply' | 'never' | { code: string }

/** The panel with a made-up answer. Nothing reaches the network. */
function Panel({
  about,
  answer,
  onApply,
  onUndo,
}: {
  about: 'task' | 'thread'
  answer: Answer
  onApply: (draft: AskAiDraft) => void
  onUndo: () => void
}) {
  const state = useAskAi({
    answer: async () => {
      if (answer === 'never') return new Promise<never>(() => {})
      if (answer === 'reply') return about === 'task' ? REPLY : MESSAGE_REPLY
      throw { errors: [{ message: answer.code, extensions: answer }] }
    },
    apply: (draft) => {
      onApply(draft)
      return about === 'task' ? onUndo : null
    },
  })
  return <AskAiPanel about={about} state={{ ...state, open: true }} />
}

const meta = {
  title: 'Ask AI/AskAiPanel',
  component: Panel,
  parameters: { layout: 'fullscreen' },
  args: { about: 'task', answer: 'reply', onApply: fn(), onUndo: fn() },
} satisfies Meta<typeof Panel>

export default meta
type Story = StoryObj<typeof meta>

const panel = () => within(document.body).findByRole('dialog')
const starter = 'Write a title for my task'

async function askStarter(name = starter) {
  const dialog = within(await panel())
  await userEvent.click(await dialog.findByRole('button', { name }))
  return dialog
}

/** Just opened on Create Task: three questions to start with. */
export const Welcome: Story = {
  play: async () => {
    const dialog = within(await panel())
    await expect(
      within(dialog.getByRole('group')).getAllByRole('button'),
    ).toHaveLength(3)
    await expect(dialog.getByRole('button', { name: 'Ask' })).toBeDisabled()
  },
}

/** The answer is on its way: no questions to press, and a second one waits. */
export const Thinking: Story = {
  args: { answer: 'never' },
  play: async () => {
    const dialog = await askStarter()
    await expect(await dialog.findByText('Thinking…')).toBeVisible()
    await expect(dialog.queryByRole('group')).toBeNull()
  },
}

/** A title and a description. Nothing goes in the form until it is pressed. */
export const Answered: Story = {
  play: async ({ args }) => {
    const dialog = await askStarter()
    const use = await dialog.findByRole('button', { name: 'Use this title' })
    await expect(args.onApply).not.toHaveBeenCalled()
    await userEvent.click(use)
    await expect(args.onApply).toHaveBeenCalledWith(REPLY.drafts[0])
    await expect(await dialog.findByText('Added to your task')).toBeVisible()
    await userEvent.click(dialog.getByRole('button', { name: 'Undo' }))
    await expect(args.onUndo).toHaveBeenCalledOnce()
    await expect(
      dialog.getByRole('button', { name: 'Make it shorter' }),
    ).toBeVisible()
  },
}

/** No answer: why, the question back in the box, and nothing else to press. */
export const Failed: Story = {
  args: { answer: { code: 'ASK_AI_UNAVAILABLE' } },
  play: async () => {
    const dialog = await askStarter()
    await expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Ask AI didn’t answer. Try again.',
    )
    await expect(dialog.getByRole('textbox')).toHaveValue(starter)
    await expect(dialog.queryByRole('group')).toBeNull()
  },
}

/** The most for one day has been asked. */
export const DailyLimit: Story = {
  args: { answer: { code: 'ASK_AI_DAILY_LIMIT' } },
  play: async () => {
    const dialog = await askStarter()
    await expect(await dialog.findByRole('alert')).toHaveTextContent(
      /100 questions today/,
    )
  },
}

/** In a conversation: a message to put in the message box. */
export const Message: Story = {
  args: { about: 'thread' },
  play: async ({ args }) => {
    const dialog = await askStarter('What should I reply?')
    await userEvent.click(
      await dialog.findByRole('button', { name: 'Put in message box' }),
    )
    await expect(args.onApply).toHaveBeenCalledWith(MESSAGE_REPLY.drafts[0])
  },
}

/** On a phone the panel is the whole screen. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  play: async () => {
    const dialog = await askStarter()
    await dialog.findByRole('button', { name: 'Use this title' })
    const frame = (await panel()).getBoundingClientRect()
    await waitFor(() => expect(frame.width).toBe(window.innerWidth))
  },
}

/** Traditional Chinese. */
export const ZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/tasks/create' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async () => {
    await expect(
      await within(await panel()).findByRole('button', {
        name: '幫我的任務寫標題',
      }),
    ).toBeVisible()
  },
}
