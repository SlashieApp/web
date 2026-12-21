import { Box, Stack, Text } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'

import {
  BRAND_WAVE_HEADER_CLEAR,
  BrandWave,
  BrandWaveBands,
  BrandWaveHeader,
  type BrandWaveProps,
} from './BrandWave'

/**
 * The brand wave: an ink surface with five green bands that drift slowly.
 * It is Slashie's brand element. Log in and Sign up open with it and the
 * full footer ends with it. It is decorative, and it holds still under
 * reduced motion. Text goes on it only in a header (`BrandWaveHeader`), in
 * white and clear of the bright bands.
 */
const meta = {
  title: 'UI/BrandWave',
  component: BrandWave,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<BrandWaveProps>

export default meta

type Story = StoryObj<typeof meta>

const waveOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-brand-wave]') as HTMLElement

/** The band on its own: 200px tall from `lg`, 140px below. */
export const Band: Story = {
  play: async ({ canvasElement }) => {
    const wave = waveOf(canvasElement)
    await expect(wave).toHaveAttribute('aria-hidden', 'true')
    const bands = [...wave.querySelectorAll<SVGElement>('[data-band]')]
    await expect(bands).toHaveLength(5)
    for (const band of bands) {
      await expect(getComputedStyle(band).animationName).toBe('brand-wave-flow')
    }
    // No curved top without a surface to join.
    await expect(wave.querySelector('[data-part=edge]')).toBeNull()
  },
}

/**
 * Under a surface: `surface` names the colour above the band, and the band's
 * top becomes a curve in that colour, so the surface flows into the wave.
 */
export const UnderSurface: Story = {
  args: { surface: 'bg.subtle' },
  render: (args) => (
    <Box bg="bg.subtle">
      <Text px={6} py={10} fontSize="sm" color="text.muted">
        The surface above the band.
      </Text>
      <BrandWave {...args} />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const wave = waveOf(canvasElement)
    const edge = wave.querySelector('[data-part=edge]') as SVGElement
    await expect(edge).not.toBeNull()
    // The curve takes the surface's colour (`bg.subtle`).
    const surface = getComputedStyle(wave.parentElement as HTMLElement)
    await expect(getComputedStyle(edge).color).toBe(surface.backgroundColor)
  },
}

/** A custom height: the band takes any box style. */
export const Tall: Story = { args: { h: '320px' } }

/**
 * The bands alone, for a custom dark frame (as Log in's header does): the
 * frame is `wave.ink`, positioned, and clips its overflow.
 */
export const BandsInAFrame: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <Stack gap={3} maxW="sm">
      <Box
        position="relative"
        overflow="hidden"
        h="240px"
        borderRadius="2xl"
        bg="wave.ink"
      >
        <BrandWaveBands />
      </Box>
    </Stack>
  ),
}

/**
 * Behind a page's title (`BrandWaveHeader`, FE-673): the ink surface with the
 * bands along its foot and a curved edge into the page. The title is white,
 * its supporting line `text.onBrandMuted`, and the block ends
 * `BRAND_WAVE_HEADER_CLEAR` above the foot, clear of the bright bands.
 */
export const Header: Story = {
  render: () => (
    <Box bg="bg.surface" minH="360px">
      <Box position="relative" isolation="isolate">
        <BrandWaveHeader />
        <Box position="relative" px={6} pt={10} pb={BRAND_WAVE_HEADER_CLEAR}>
          <Text as="h1" textStyle="heading-xl" color="text.onBrand">
            Account
          </Text>
          <Text mt={2} fontSize="sm" color="text.onBrandMuted">
            Email, phone and sign-in.
          </Text>
        </Box>
      </Box>
      <Text px={6} py={6} fontSize="sm" color="text.muted">
        The page under the header.
      </Text>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const header = canvasElement.querySelector(
      '[data-brand-wave-header]',
    ) as HTMLElement
    await expect(header).toHaveAttribute('aria-hidden', 'true')
    await expect(header.querySelectorAll('[data-band]')).toHaveLength(5)
    // The curved edge is the page's colour (`bg.surface`).
    const edge = header.querySelector('[data-part=edge]') as SVGElement
    const page = header.parentElement?.parentElement as HTMLElement
    await expect(getComputedStyle(edge).color).toBe(
      getComputedStyle(page).backgroundColor,
    )
  },
}
