'use client'

import { Box, Stack } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { useI11n } from '@/i18n/useI11n'
import { STATUS_CARD_MAX_W } from '@/theme/pageContainer'
import { touchTargetCss } from '@/theme/styles'
import { MARKETING_HOME } from '@/utils/appRoutes'
import { Link, Logo, PageContainer } from '@ui'

import bag from '../i11n.json'
import { AuthBackButton } from './AuthBackButton'
import { AuthLinks } from './AuthLinks'

/**
 * Every auth page but Log in and Sign up (those have the wave shell,
 * FE-664): the logo with a way back, one centred column, and the links row
 * (`AuthLinks`). The column is the status card width (R6, `STATUS_CARD_MAX_W`)
 * and the page gutters sit outside it, so the auth card is the same width as
 * every other centred card.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  const t = useI11n(bag).shell

  return (
    <PageContainer display="flex" flexDirection="column" flex={1}>
      <Stack
        w="full"
        maxW={STATUS_CARD_MAX_W}
        mx="auto"
        flex={1}
        py={{ base: 8, md: 12 }}
        gap={{ base: 6, lg: 8 }}
      >
        <Box position="relative" display="flex" justifyContent="center">
          <AuthBackButton />
          <Link
            href={MARKETING_HOME}
            aria-label={t.home}
            position="relative"
            _hover={{ opacity: 0.92 }}
            css={touchTargetCss}
          >
            <Logo h="36px" />
          </Link>
        </Box>
        <Stack as="main" flex={1} justify="center" w="full" minW={0}>
          {children}
        </Stack>
        <AuthLinks />
      </Stack>
    </PageContainer>
  )
}
