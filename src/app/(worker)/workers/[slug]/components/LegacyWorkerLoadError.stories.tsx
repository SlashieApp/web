import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { getRouter } from '@storybook/nextjs-vite/navigation.mock'
import { expect, userEvent, within } from 'storybook/test'

import { LegacyWorkerLoadError } from './LegacyWorkerLoadError'

/** `/workers/[slug]` when the worker could not be looked up. */
const meta = {
  title: 'Workers/LegacyWorkerLoadError',
  component: LegacyWorkerLoadError,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof LegacyWorkerLoadError>

export default meta
type Story = StoryObj<typeof meta>

/** Try again loads the page from the server again. */
export const TryAgain: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      await within(canvasElement).findByRole('button', { name: 'Try again' }),
    )
    await expect(getRouter().refresh).toHaveBeenCalledOnce()
  },
}
