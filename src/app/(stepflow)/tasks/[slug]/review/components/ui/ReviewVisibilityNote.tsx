'use client'

import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import { LuEye } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'

import bag from '../../i11n.json'

/**
 * Who will see the review, and when: neither side reads the other's until both
 * have reviewed or 14 days have passed. The same note as under a quote.
 */
export function ReviewVisibilityNote() {
  const t = useI11n(bag).visibility
  return (
    <HStack align="start" gap={3} p={4} rounded="xl" bg="bg.subtle">
      <Box color="text.muted" mt={0.5} flexShrink={0}>
        <LuEye size={20} aria-hidden />
      </Box>
      <Stack gap={1}>
        <Text fontSize="sm" fontWeight={500} color="text.default">
          {t.title}
        </Text>
        <Text fontSize="sm" color="text.muted">
          {t.body}
        </Text>
      </Stack>
    </HStack>
  )
}
