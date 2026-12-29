import { Box, HStack, Heading, Stack, Text } from '@chakra-ui/react'

import { Button } from '@ui'

import { SECTION_PY } from '@/app/(marketing)/components/layout/MarketingFrame'
import { PageContainer } from '@/ui/PageContainer'

import { Magnetic } from '../Magnetic'
import { Reveal } from '../Reveal'
import { LandingCtaLink } from './LandingCtaLink'
import type { LandingCtaLinks } from './landingCtaPath'

type CtaLink = { label: string } & LandingCtaLinks

/** The section heading's id, which names the landmark. */
export const FINAL_CTA_HEADING_ID = 'landing-final-cta-heading'

/**
 * The final call to action (tone refresh, train 2, item 7): a closing beat of
 * one centred line, one sentence and two ways in. Post a task is the green
 * pill (the primary action, green 400 with an ink label); Become a worker is
 * the outline pill (white, a 1px `border.strong` hairline, an ink label), and
 * the green pill carries the `data-page-green-action` hook the header watches
 * (the header's Get started is quiet while it is on screen). It is
 * the only centred section besides the hero, so it has no eyebrow and no icon:
 * an eyebrow would need a string, and the train allows none.
 *
 * The heading is `display-lg` (34/41 on a phone growing to 44/48, at 500 and
 * -0.035em), as `SectionHead`'s is. The section is a landmark named by that
 * heading.
 *
 * Unlike the panels above it, it is transparent (the page's white shows
 * through). The text block is at most 40rem wide and centred.
 *
 * Hrefs come localized.
 */
export function FinalCtaBand({
  copy,
  primary,
  secondary,
}: {
  copy: { heading: string; body: string }
  primary: CtaLink
  secondary: CtaLink
}) {
  return (
    <Box
      as="section"
      data-final-cta=""
      aria-labelledby={FINAL_CTA_HEADING_ID}
      py={SECTION_PY}
    >
      <PageContainer>
        <Stack
          align="center"
          textAlign="center"
          gap={{ base: 8, md: 10 }}
          maxW="40rem"
          mx="auto"
        >
          <Reveal>
            <Stack gap={4} align="center">
              <Heading
                as="h2"
                id={FINAL_CTA_HEADING_ID}
                textStyle="display-lg"
                textWrap="balance"
              >
                {copy.heading}
              </Heading>
              <Text textStyle="text-lg" color="text.muted" textWrap="balance">
                {copy.body}
              </Text>
            </Stack>
          </Reveal>
          <Reveal delayMs={120}>
            <HStack gap={3} flexWrap="wrap" justify="center">
              <Magnetic>
                {/* The page's green action: the header's Get started gives way
                    while this pill is on screen (`pageGreenWatch`). */}
                <Button
                  asChild
                  size="lg"
                  variant="primary"
                  data-page-green-action=""
                >
                  <LandingCtaLink
                    href={primary.href}
                    signedInHref={primary.signedInHref}
                  >
                    {primary.label}
                  </LandingCtaLink>
                </Button>
              </Magnetic>
              <Button asChild size="lg" variant="secondary">
                <LandingCtaLink
                  href={secondary.href}
                  signedInHref={secondary.signedInHref}
                >
                  {secondary.label}
                </LandingCtaLink>
              </Button>
            </HStack>
          </Reveal>
        </Stack>
      </PageContainer>
    </Box>
  )
}
