import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import type { CreateTaskStepId } from '../../../views'
import { CreateTaskStepper } from './CreateTaskStepper'

const done = (...steps: CreateTaskStepId[]) => new Set(steps)

const meta = {
  title: 'Create task/CreateTaskStepper',
  component: CreateTaskStepper,
  parameters: { layout: 'padded' },
  args: { active: 'location', done: done(), onSelect: fn() },
} satisfies Meta<typeof CreateTaskStepper>

export default meta
type Story = StoryObj<typeof meta>

/** First step: every later step is locked. */
export const Location: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('button')).toHaveLength(5)
    await expect(canvas.getByRole('button', { name: /Task/ })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: /Details/ })).toBeDisabled()
  },
}

/** The task: the location is done, so it is a button back; Details waits. */
export const Task: Story = {
  args: { active: 'details', done: done('location') },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: /Details/ })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: /Location/ }))
    await expect(args.onSelect).toHaveBeenCalledWith('location')
  },
}

/** Details (FE-355): after the task; timing and budget wait until it is passed. */
export const Details: Story = {
  args: { active: 'photos', done: done('location', 'details') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: /Task/ })).toBeEnabled()
    await expect(
      canvas.getByRole('button', { name: /Timing and budget/ }),
    ).toBeDisabled()
  },
}

/** Review: every step before it is done and reachable. */
export const Review: Story = {
  args: {
    active: 'review',
    done: done('location', 'details', 'photos', 'timingBudget'),
  },
}

/** Back on the map after finishing later steps: they keep their ticks. */
export const RevisitingTheMap: Story = {
  args: {
    active: 'location',
    done: done('location', 'details', 'photos'),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: /Timing and budget/ }),
    ).toBeEnabled()
  },
}
