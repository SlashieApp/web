import { Box } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { AppShell } from '@/ui/AppShell'

type AccountShellProps = {
  children: ReactNode
  hasSession?: boolean
}

/**
 * The settings home's chrome: shared app Header + scrolling main + bottom nav.
 * Its title and sections come with DashboardPageLayout, not a second header,
 * and so does the page container: the shell has none of its own.
 */
export function AccountShell({
  children,
  hasSession = false,
}: AccountShellProps) {
  return (
    <AppShell hasSession={hasSession} bg="bg.canvas" color="text.default">
      {/* The page's sticky header brings its own top spacing. */}
      <Box pb={{ base: 5, md: 6 }} display="flex" flexDirection="column">
        {children}
      </Box>
    </AppShell>
  )
}
