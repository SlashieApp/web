'use client'

import { Box, HStack, type StackProps, Text } from '@chakra-ui/react'
import { LuMapPin } from 'react-icons/lu'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'

import bag from '../../i11n.json'

export type TaskAreaChipProps = Omit<StackProps, 'children'> & {
  /** What workers see before accept (the town at the pin); empty while looking up. */
  area: string
}

/**
 * "Workers will see: {area}" (FE-70): under the pin on Post a task's map, and
 * under the small map on Edit task. Read out as the pin moves.
 */
export function TaskAreaChip({ area, ...props }: TaskAreaChipProps) {
  const t = useI11n(bag).location
  return (
    <HStack
      gap={1.5}
      maxW="full"
      px={3}
      py={0.5}
      borderRadius="full"
      bg="status.success.soft"
      color="text.default"
      aria-live="polite"
      {...props}
    >
      <Box color="action.primary" flexShrink={0} aria-hidden>
        <LuMapPin size={14} />
      </Box>
      <Text fontSize="sm" fontWeight={500} lineClamp={1}>
        {area ? formatMessage(t.workersWillSee, { area }) : t.areaPending}
      </Text>
    </HStack>
  )
}
