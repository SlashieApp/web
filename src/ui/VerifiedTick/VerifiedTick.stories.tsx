import { HStack, Heading, Stack, Text } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import { VerifiedTick } from './VerifiedTick'

/**
 * The tick next to a verified worker's name (FE-655). The caller passes the
 * label in the reader's language.
 */
const meta = {
  title: 'UI/VerifiedTick',
  component: VerifiedTick,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: { label: 'Verified', size: 16 },
} satisfies Meta<typeof VerifiedTick>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const tick = within(canvasElement).getByRole('img', { name: 'Verified' })
    await expect(tick).toBeVisible()
  },
}

export const TraditionalChinese: Story = {
  args: { label: '已驗證' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('img', { name: '已驗證' }),
    ).toBeVisible()
  },
}

/** The three sizes in use: a card, a row, a profile heading. */
export const BesideAName: Story = {
  render: (args) => (
    <Stack gap={4}>
      <HStack gap={1}>
        <Heading size="sm">Amelia Clarke</Heading>
        <VerifiedTick {...args} size={14} />
      </HStack>
      <HStack gap={1}>
        <Text fontWeight={600}>Amelia Clarke</Text>
        <VerifiedTick {...args} size={16} />
      </HStack>
      <HStack gap={2}>
        <Heading size="2xl">Amelia Clarke</Heading>
        <VerifiedTick {...args} size={22} />
      </HStack>
    </Stack>
  ),
}
