'use client'

import { Box, Text } from '@chakra-ui/react'
import type { Ref } from 'react'

import { Textarea, type TextareaProps } from './Textarea'

export type CountedTextareaProps = Omit<
  TextareaProps,
  'value' | 'onChange' | 'maxLength'
> & {
  value: string
  onChange: (value: string) => void
  /** The most characters it takes; the count reads "49/250". */
  maxLength: number
  ref?: Ref<HTMLTextAreaElement>
}

/**
 * A {@link Textarea} that says how much of its limit is used, in the corner a
 * resize grip would take, so the line under it is free for a helper. The box
 * grows with its text.
 */
export function CountedTextarea({
  value,
  onChange,
  maxLength,
  ref,
  ...props
}: CountedTextareaProps) {
  return (
    <Box position="relative" w="full">
      <Textarea
        ref={ref}
        value={value}
        maxLength={maxLength}
        pb={10}
        resize="none"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
      <Text
        position="absolute"
        bottom={3}
        right={0}
        fontSize="xs"
        color="text.muted"
        pointerEvents="none"
      >
        {value.length}/{maxLength}
      </Text>
    </Box>
  )
}
