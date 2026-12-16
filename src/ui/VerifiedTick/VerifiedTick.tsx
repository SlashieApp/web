import { Box } from '@chakra-ui/react'
import { LuCheck } from 'react-icons/lu'

export type VerifiedTickProps = {
  /** Read to screen readers and shown on hover, e.g. "Verified". */
  label: string
  /** Disc size in px. 14 on a card, 16 beside a name in a row, 22 on a profile. */
  size?: number
}

/**
 * The tick next to a verified worker's name (FE-655). One mark everywhere a
 * worker's name is shown to someone else. Whether a worker is verified comes
 * from the API (`worker.isVerified`); render this only when it is true.
 */
export function VerifiedTick({ label, size = 16 }: VerifiedTickProps) {
  return (
    <Box
      as="span"
      role="img"
      aria-label={label}
      title={label}
      data-verified-tick=""
      display="inline-flex"
      alignItems="center"
      justifyContent="center"
      boxSize={`${size}px`}
      borderRadius="full"
      bg="action.primary"
      color="text.onGreen"
      flexShrink={0}
    >
      <LuCheck size={Math.round(size * 0.6)} strokeWidth={3.5} aria-hidden />
    </Box>
  )
}
