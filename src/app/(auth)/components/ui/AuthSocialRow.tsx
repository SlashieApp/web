'use client'

import { Box, HStack } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { FormDivider } from '@ui'

import { ConsentLine } from './ConsentLine'

/**
 * Log in and Sign up's other ways in (FE-668): under the form and its main
 * button, the "Or continue with" divider (which owns its 24 above and below),
 * then Google and Apple as a centred row of round icon buttons 24 apart.
 *
 * `consent` puts the consent line a field gap under the row (Log in, Ryan
 * 20 Dec): Google and Apple make an account for someone new there too
 * (FE-570), and email log in never does, so the line sits with the buttons it
 * is about. Sign up shows the line above its main button instead.
 */
export function AuthSocialRow({
  consent = false,
  children,
}: {
  consent?: boolean
  /** The round Google and Apple buttons. */
  children: ReactNode
}) {
  return (
    <Box w="full" data-auth-social="">
      <FormDivider />
      <HStack gap={6} justify="center" data-auth-social-row="">
        {children}
      </HStack>
      {consent ? (
        <Box mt="form.fieldGap">
          <ConsentLine align="center" />
        </Box>
      ) : null}
    </Box>
  )
}
