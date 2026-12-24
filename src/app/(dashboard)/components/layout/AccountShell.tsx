import { Box } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { clearOfEdge, safeArea } from '@/theme/safeArea'
import { AppShell } from '@/ui/AppShell'

type AccountShellProps = {
  children: ReactNode
  hasSession?: boolean
}

/**
 * The settings home's chrome: shared app Header + scrolling main, with no bottom
 * nav (`shouldHideMobileNav`). Its title and sections come with
 * DashboardPageLayout, not a second header, and so does the page container: the
 * shell has none of its own.
 */
export function AccountShell({
  children,
  hasSession = false,
}: AccountShellProps) {
  return (
    <AppShell hasSession={hasSession} bg="bg.canvas" color="text.default">
      {/* The page's sticky header brings its own top spacing. With no bottom
          nav here, the end of the page clears a phone's home bar itself. */}
      <Box
        pb={clearOfEdge(safeArea.bottom, 5, 6)}
        display="flex"
        flexDirection="column"
      >
        {children}
      </Box>
    </AppShell>
  )
}
