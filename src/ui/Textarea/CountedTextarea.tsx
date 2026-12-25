'use client'

import { Box, Text } from '@chakra-ui/react'
import { type Ref, useId } from 'react'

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
 * grows with its text. A screen reader hears the count with the box, and once
 * more when it is full: a longer paste is cut there.
 */
export function CountedTextarea({
  value,
  onChange,
  maxLength,
  ref,
  'aria-describedby': describedBy,
  ...props
}: CountedTextareaProps) {
  const countId = useId()
  const count = `${value.length}/${maxLength}`
  return (
    <Box position="relative" w="full">
      <Textarea
        ref={ref}
        value={value}
        maxLength={maxLength}
        pb={10}
        resize="none"
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={[countId, describedBy].filter(Boolean).join(' ')}
        {...props}
      />
      <Text
        id={countId}
        position="absolute"
        bottom={3}
        right={0}
        fontSize="xs"
        color="text.muted"
        pointerEvents="none"
      >
        {count}
      </Text>
      <Box srOnly aria-live="polite">
        {value.length >= maxLength ? count : null}
      </Box>
    </Box>
  )
}
