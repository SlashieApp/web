import { Box, Stack } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { ReactNode } from 'react'
import { expect, waitFor } from 'storybook/test'

import { TaskDetailProvider } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import {
  STORY_TASK_ID,
  storyTaskDetail,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import { expectPx } from '@/ui/PageContainer/pageLines.testing'

import { ThreadTaskCard } from './ThreadInvitationCards'
import { ThreadInvoice } from './ThreadInvoice'
import { messagesStory } from './messagesStoryDecorator'
import { invoicedTask } from './messagesStoryFixtures'

/** The same card twice: its task has loaded, then its task is still loading. */
const loadedThenWaiting = (card: ReactNode) => (
  <Stack gap={3} maxW="420px">
    {[STORY_TASK_ID, 'task-waiting'].map((taskId) => (
      <Box key={taskId} data-card={taskId}>
        <TaskDetailProvider taskId={taskId} captureView={false}>
          {card}
        </TaskDetailProvider>
      </Box>
    ))}
  </Stack>
)

/**
 * FE-747: a card in the conversation that reads the task holds its room while
 * the task loads, as tall as it will be, so the messages do not move.
 */
const meta = {
  title: 'Messages/ThreadCardsWaiting',
  play: async ({ canvasElement }) => {
    const height = (taskId: string) =>
      (canvasElement.querySelector(`[data-card="${taskId}"]`) as HTMLElement)
        .offsetHeight
    const [loaded] = canvasElement.querySelectorAll('[data-card]')
    await waitFor(() =>
      expect(
        loaded?.querySelector(
          '[data-thread-task-card], [data-thread-invoice="sent"]',
        ),
      ).not.toBeNull(),
    )
    await expect(height('task-waiting')).toBeGreaterThan(0)
    expectPx(height('task-waiting'), height(STORY_TASK_ID))
  },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** The invoice, under "Invoice sent". */
export const Invoice: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    task: invoicedTask('owner', 'sent'),
  }),
  render: () => loadedThenWaiting(<ThreadInvoice />),
}

/** The task a worker was asked to quote on. */
export const InvitedTask: Story = {
  decorators: messagesStory({
    viewer: 'worker',
    task: storyTaskDetail({ quotes: [] }),
  }),
  render: () => loadedThenWaiting(<ThreadTaskCard />),
}
