'use client'

import { HStack, type StackProps, Text } from '@chakra-ui/react'

import { Button } from '@ui'

/**
 * A list that could not be loaded says so and offers to try again. It never
 * reads as an empty area (FE-697).
 */
export function LoadFailedNotice({
  message,
  retryLabel,
  onRetry,
  ...rest
}: {
  message: string
  retryLabel: string
  onRetry: () => void
} & StackProps) {
  return (
    <HStack
      role="alert"
      justify="space-between"
      gap={3}
      px={4}
      py={3}
      borderRadius="lg"
      bg="status.warning.soft"
      borderWidth="1px"
      borderColor="border.default"
      {...rest}
    >
      <Text fontSize="sm" color="text.default">
        {message}
      </Text>
      <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
        {retryLabel}
      </Button>
    </HStack>
  )
}
