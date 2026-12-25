'use client'

import { Box, type BoxProps } from '@chakra-ui/react'

import { useI11n } from '@/i18n/useI11n'

import bag from '../i11n.json'

/**
 * The thin running line over results that stay on screen while newer ones
 * load. Place it with the props; its keyframes are in the theme.
 */
export function RefreshingBar(props: BoxProps) {
  const t = useI11n(bag)

  return (
    <Box
      role="progressbar"
      aria-label={t.updatingResults}
      position="absolute"
      left={0}
      right={0}
      h="3px"
      zIndex={2}
      overflow="hidden"
      borderRadius="full"
      bg="bg.subtle"
      {...props}
    >
      <Box
        h="full"
        w="40%"
        borderRadius="full"
        bg="action.primary"
        css={{
          animation: 'slashieSearchProgress 1.1s ease-in-out infinite',
          '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
            width: '100%',
            opacity: 0.6,
          },
        }}
      />
    </Box>
  )
}
