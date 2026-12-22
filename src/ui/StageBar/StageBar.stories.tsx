import { Box, Stack } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Button } from '../Button/Button'
import { StageBar } from './StageBar'

const STAGES = ['Booked', 'Job day', 'Invoice sent', 'Paid']

const meta = {
  title: 'UI/StageBar',
  component: StageBar,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: { stages: STAGES, current: 0, 'aria-label': 'How far the job has got' },
  render: (args) => (
    <Box maxW="520px">
      <StageBar {...args} />
    </Box>
  ),
} satisfies Meta<typeof StageBar>

export default meta
type Story = StoryObj<typeof meta>

/** How much of each segment is filled, 0 to 1, as it is drawn. */
function fills(list: HTMLElement): number[] {
  return [...list.children].map((stage) => {
    const track = stage.firstElementChild as HTMLElement
    const fill = track.firstElementChild as HTMLElement
    return (
      Math.round(
        (fill.getBoundingClientRect().width /
          track.getBoundingClientRect().width) *
          100,
      ) / 100
    )
  })
}

/** Just started: the first stage. */
export const FirstStage: Story = {
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole('list', {
      name: 'How far the job has got',
    })
    await expect(fills(list)).toEqual([1, 0, 0, 0])
    // The stage it is at is told by more than its colour.
    const items = within(list).getAllByRole('listitem')
    await expect(
      items.map((item) => item.getAttribute('aria-current')),
    ).toEqual(['step', null, null, null])
  },
}

/** Part of the way: the stage it is at and the ones before it are filled. */
export const PartWay: Story = {
  args: { current: 2 },
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole('list')
    await expect(fills(list)).toEqual([1, 1, 1, 0])
    await expect(list.querySelector('[aria-current=step]')?.textContent).toBe(
      'Invoice sent',
    )
  },
}

/** Every stage reached. */
export const Finished: Story = { args: { current: 3 } }

function Moving() {
  const [current, setCurrent] = useState(0)
  return (
    <Stack gap={4} maxW="520px" align="flex-start">
      <Box w="full">
        <StageBar stages={STAGES} current={current} aria-label="Progress" />
      </Box>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setCurrent((at) => (at + 1) % STAGES.length)}
      >
        Next stage
      </Button>
    </Stack>
  )
}

/** It moves on in place: only the next segment fills. */
export const MovesOn: Story = {
  render: () => <Moving />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Next stage' }))
    await waitFor(() =>
      expect(fills(canvas.getByRole('list'))).toEqual([1, 1, 0, 0]),
    )
  },
}

/** A narrow phone: every name still fits under its own segment. */
export const Narrow: Story = {
  args: { current: 1 },
  render: (args) => (
    <Box w="288px">
      <StageBar {...args} />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole('list')
    for (const stage of list.children) {
      await expect(stage.scrollWidth).toBeLessThanOrEqual(stage.clientWidth)
    }
  },
}
