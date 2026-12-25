import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { type MeSnapshot, useUserStore } from '@/app/(auth)/store/user'
import { LocaleProvider } from '@/i18n/LocaleProvider'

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
 * that, invites the reader to be first, and does not blame a search (FE-675,
 * FE-697).
 */
export const NoFilters: Story = {
  decorators: [withTaskBrowseStory({ tasks: [] })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // On a narrow phone the title breaks between its two sentences.
    await canvas.findByText('No tasks here yet. Be the first.')
    await expect(
      canvas.getByRole('link', { name: 'Post a task' }),
    ).toHaveAttribute('href', '/tasks/create')
    await expect(
      canvas.getByRole('link', { name: 'Become a worker' }),
    ).toHaveAttribute('href', '/worker/setup')
    expect(canvas.queryByText('No tasks match your search')).toBeNull()
    expect(canvas.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  },
}

/** A worker is not asked to become one: they read that new tasks show here. */
export const NoFiltersWorker: Story = {
  decorators: [withTaskBrowseStory({ tasks: [] })],
  beforeEach: () => {
    useUserStore.setState({
      me: { id: 'viewer-1', worker: { id: 'worker-1' } } as MeSnapshot,
    })
    return () => useUserStore.setState({ me: null })
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'No tasks here yet' })
    await canvas.findByText('New tasks show here as soon as someone posts one.')
    await canvas.findByRole('link', { name: 'Post a task' })
    expect(canvas.queryByRole('link', { name: 'Become a worker' })).toBeNull()
  },
}

/** The same invitation in Chinese. */
export const NoFiltersZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/search' } } },
  decorators: [
    withTaskBrowseStory({ tasks: [] }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: '這裡還沒有任務，由你開始。' })
    await canvas.findByRole('link', { name: '成為工作者' })
  },
}

/** A filter is applied: the card only offers Clear filters, which clears it. */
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
