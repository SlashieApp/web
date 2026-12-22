'use client'

import { Box, Stack } from '@chakra-ui/react'
import { useCallback, useState } from 'react'

import { useI11n } from '@/i18n/useI11n'
import { RichTextView } from '@/ui/RichText'
import { Button } from '@ui'

import bag from '../../../i11n.json'

/**
 * A task's description, formatted as the customer wrote it and clamped to
 * `lines`, with Show more once it overflows. The task page shows six lines;
 * the quote page, where it is a reminder beside the form, fewer and smaller.
 */
export function TaskDescriptionText({
  text,
  lines = 6,
  size = 'md',
}: {
  text: string
  lines?: number
  size?: 'sm' | 'md'
}) {
  const t = useI11n(bag)
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const check = () => setOverflows(node.scrollHeight > node.clientHeight + 1)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <Stack gap={1} align="flex-start">
      <Box
        ref={measure}
        fontSize={size}
        color={size === 'sm' ? 'text.muted' : 'text.default'}
        lineHeight="tall"
        lineClamp={expanded ? undefined : lines}
      >
        <RichTextView value={text} />
      </Box>
      {expanded || overflows ? (
        <Button
          variant="ghost"
          size="sm"
          px={0}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t.details.showLess : t.details.showMore}
        </Button>
      ) : null}
    </Stack>
  )
}
