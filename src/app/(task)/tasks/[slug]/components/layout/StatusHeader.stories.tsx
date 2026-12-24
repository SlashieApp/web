import { Box, Text } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'

import {
  COMPACT_DETAIL_HERO_PX,
  compactDetailHeroPx,
} from '@/app/(task)/helpers/marketplaceMap/overlay/config'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { StatusHeader } from './StatusHeader'

/** The band is transparent; a dashed frame shows how tall it is. */
const meta = {
  title: 'Task detail/Layout/StatusHeader',
  component: StatusHeader,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <Box
        position="relative"
        borderBottomWidth="2px"
        borderStyle="dashed"
        borderColor="border.strong"
        bg="bg.subtle"
      >
        <Story />
        <Text
          position="absolute"
          bottom={2}
          left={4}
          fontSize="xs"
          color="text.muted"
        >
          Map shows through this band
        </Text>
      </Box>
    ),
  ],
} satisfies Meta<typeof StatusHeader>

export default meta
type Story = StoryObj<typeof meta>

/** The band is `px` tall, and the camera takes it to be the same. */
async function expectBand(
  canvasElement: HTMLElement,
  fullPx: number,
  px: number,
) {
  const band = canvasElement.querySelector('[aria-hidden]')
  const drawn = band?.getBoundingClientRect().height ?? 0
  await expect(Math.abs(drawn - px)).toBeLessThan(1)
  await expect(compactDetailHeroPx(window.innerHeight, fullPx)).toBe(px)
}

/** Phone: the 420px map band above the title. */
export const Phone: Story = {
  ...viewportAt(390, 844),
  play: async ({ canvasElement }) =>
    expectBand(canvasElement, COMPACT_DETAIL_HERO_PX.base, 420),
}

/** Tablet: a taller 480px band. */
export const Tablet: Story = {
  ...viewportAt(820, 1180),
  play: async ({ canvasElement }) =>
    expectBand(canvasElement, COMPACT_DETAIL_HERO_PX.md, 480),
}

/** A phone held sideways: 72% of the window, so the title under it shows (FE-685). */
export const Sideways: Story = {
  ...viewportAt(844, 390),
  play: async ({ canvasElement }) =>
    expectBand(canvasElement, COMPACT_DETAIL_HERO_PX.md, 281),
}

/** The shortest window still has 280 of it, or no map would show over the title. */
export const VeryShort: Story = {
  ...viewportAt(667, 320),
  play: async ({ canvasElement }) =>
    expectBand(canvasElement, COMPACT_DETAIL_HERO_PX.base, 280),
}
