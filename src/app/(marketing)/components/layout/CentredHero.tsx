import { Box, Heading, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { SECTION_PY } from '@/app/(marketing)/components/layout/MarketingFrame'
import {
  HERO_GLOW,
  HERO_PB_BARE,
  riseIn,
} from '@/app/(marketing)/components/ui/landing/hero/HeroSection'
import { BRAND_WAVE_HEADER_CLEAR, BrandWaveHeader } from '@/ui/BrandWave'
import { HEADER_MIN_HEIGHT } from '@/ui/Header/shell/headerShell'
import { PageContainer } from '@/ui/PageContainer'

/** The wave hero's copy starts this far under the header. */
const WAVE_PT = { base: 10, md: 14, lg: 16 } as const

/**
 * The top of a marketing page, built like Home's hero (FE-552, FE-554): the
 * faint radial grey under the header, the h1 in `display-2xl` and the body in
 * `text-lg` muted, centred and rising in as Home's do. What the page shows
 * first (Pricing's plans) follows under the copy in the same
 * section and rises in a beat later. The section is a landmark named by the h1.
 *
 * `tone="wave"` (FE-673, Pricing): the copy sits on the brand wave, white on
 * the ink surface with the drifting bands along its foot, and a curved edge
 * leads into what the page shows first, which stays on the page's white.
 */
export function CentredHero({
  headingId,
  heading,
  body,
  eyebrow,
  note,
  tone,
  children,
  ...dataAttrs
}: {
  headingId: string
  heading: string
  body: string
  /** A small label over the title (the legal pages' "Legal"). */
  eyebrow?: ReactNode
  /** A small line right under the body (the legal pages' "Last updated"). */
  note?: ReactNode
  /** `wave`: the copy sits on the brand wave, in white. */
  tone?: 'wave'
  /** What the page shows first, under the copy. */
  children?: ReactNode
} & Record<`data-${string}`, string>) {
  const copy = (
    <Stack
      align="center"
      textAlign="center"
      gap={{ base: 5, md: 6 }}
      mx="auto"
      maxW="54rem"
    >
      {eyebrow ? (
        <Box data-hero-eyebrow="" {...riseIn(0)}>
          {eyebrow}
        </Box>
      ) : null}
      <Heading
        as="h1"
        id={headingId}
        textStyle="display-2xl"
        textWrap="balance"
        color={tone === 'wave' ? 'text.onBrand' : undefined}
        {...riseIn(0)}
      >
        {heading}
      </Heading>
      <Text
        textStyle="text-lg"
        color={tone === 'wave' ? 'text.onBrandMuted' : 'text.muted'}
        textWrap="balance"
        maxW="56ch"
        {...riseIn(60)}
      >
        {body}
      </Text>
      {note ? (
        <Box data-hero-note="" {...riseIn(60)}>
          {note}
        </Box>
      ) : null}
    </Stack>
  )

  if (tone === 'wave') {
    return (
      <Box
        as="section"
        position="relative"
        aria-labelledby={headingId}
        {...dataAttrs}
      >
        {/* Over the frame's rails (1), so no line crosses the ink. */}
        <Box
          data-hero-wave=""
          position="relative"
          isolation="isolate"
          zIndex={2}
        >
          <BrandWaveHeader />
          <PageContainer position="relative">
            <Box pt={WAVE_PT} pb={BRAND_WAVE_HEADER_CLEAR}>
              {copy}
            </Box>
          </PageContainer>
        </Box>
        {children ? (
          <PageContainer>
            <Box
              minW={0}
              mx="auto"
              maxW="64rem"
              pt={{ base: 8, md: 10 }}
              pb={HERO_PB_BARE}
              {...riseIn(120)}
            >
              {children}
            </Box>
          </PageContainer>
        ) : null}
      </Box>
    )
  }

  return (
    <Box
      as="section"
      position="relative"
      aria-labelledby={headingId}
      {...dataAttrs}
    >
      <Box
        aria-hidden
        position="absolute"
        top={{
          base: `-${HEADER_MIN_HEIGHT.base}`,
          md: `-${HEADER_MIN_HEIGHT.md}`,
        }}
        left={0}
        right={0}
        bottom={0}
        zIndex={-2}
        pointerEvents="none"
        bgImage={HERO_GLOW}
      />
      <PageContainer>
        <Stack
          gap={{ base: 10, md: 14 }}
          pt={SECTION_PY}
          pb={HERO_PB_BARE}
          mx="auto"
          maxW="64rem"
        >
          {copy}
          {children ? (
            <Box minW={0} {...riseIn(120)}>
              {children}
            </Box>
          ) : null}
        </Stack>
      </PageContainer>
    </Box>
  )
}
