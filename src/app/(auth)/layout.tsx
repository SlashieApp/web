'use client'

import { Box } from '@chakra-ui/react'
import { usePathname } from 'next/navigation'
import { useCallback, useRef } from 'react'

import { AccountSuspendedBanner } from '@/app/(auth)/components/ui/AccountSuspendedBanner'
import { AuthShell } from '@/app/(auth)/components/ui/AuthShell'
import { AuthWaveShell } from '@/app/(auth)/components/wave/AuthWaveShell'
import { authEntryFor } from '@/app/(auth)/helpers/authWave'
import { markAuthSurfaceSession } from '@/utils/analytics'

/**
 * One layout for every auth page: the suspended banner, then the shell. Log
 * in and Sign up share the wave shell, which stays mounted between the two
 * so it can morph (FE-664); every other auth page has the plain shell.
 */
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const markedRef = useRef(false)
  const entry = authEntryFor(usePathname())

  const onAuthSurfaceRef = useCallback((node: HTMLDivElement | null) => {
    if (!node || markedRef.current) return
    markedRef.current = true
    markAuthSurfaceSession()
  }, [])

  return (
    <Box
      ref={onAuthSurfaceRef}
      flex={1}
      bg="bg.canvas"
      display="flex"
      flexDirection="column"
      minH="screen"
      w="full"
    >
      <AccountSuspendedBanner />
      {entry ? (
        <AuthWaveShell entry={entry}>{children}</AuthWaveShell>
      ) : (
        <AuthShell>{children}</AuthShell>
      )}
    </Box>
  )
}
