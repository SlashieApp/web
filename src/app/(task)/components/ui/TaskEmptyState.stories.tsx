import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { withTaskBrowseStory } from '../../helpers/taskBrowseStoryDecorator'
import { TaskEmptyState } from './TaskEmptyState'

const meta = {
  title: 'Tasks/TaskEmptyState',
  component: TaskEmptyState,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <Box maxW="460px">
        <Story />
      </Box>
    ),
  ],
} satisfies Meta<typeof TaskEmptyState>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Nothing typed and no filter, so there are no open tasks at all: the card says
 * that and offers Post a task, and does not blame a search (FE-675).
 */
export const NoFilters: Story = {
  decorators: [withTaskBrowseStory({ tasks: [] })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('No open tasks right now')
    await expect(
      canvas.getByRole('link', { name: 'Post a task' }),
    ).toHaveAttribute('href', '/tasks/create')
    expect(canvas.queryByText('No tasks match your search')).toBeNull()
    expect(canvas.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  },
}

/** A filter is applied: the card also offers Clear filters, which clears it. */
export const WithFilters: Story = {
  decorators: [
    withTaskBrowseStory({
      tasks: [],
      initialState: { searchText: 'chandelier' },
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('No tasks match your search')
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Clear filters' }),
    )
    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: 'Clear filters' }),
      ).toBeNull(),
    )
  },
}
