import { Box } from '@chakra-ui/react'

/**
 * StepFlow shell — focused multi-step routes only.
 * Does not mount app Header; each page owns chrome via StepFlowLayout.
 */
export default function StepFlowLayoutRoute({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <Box minH="screen" bg="bg.canvas" display="flex" flexDirection="column">
      {children}
    </Box>
  )
}
