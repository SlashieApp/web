'use client'

import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'

/**
 * SDL DetailRow — a labelled metadata row: leading icon, label, value, and an
 * optional muted sub-line. Used in the task-detail "Task details" card and
 * anywhere icon + label + value rows are needed. References SDL roles only.
 *
 * Under a heading that already names the row (a `TimelineGroup`, FE-638) the
 * label is left out and the row is `compact`: icon and value only, with no
 * space above or below (the stack it sits in sets the gap).
 */
export type DetailRowProps = {
  /** Leading glyph (icon node). Rendered in a muted pod, decorative. */
  icon: ReactNode
  /** Left out when a heading above the row already says it. */
  label?: string
  /** Primary value — string or rich node (e.g. value + trailing badge). */
  children: ReactNode
  /** Muted secondary line under the value. */
  subLine?: string
  /** Hairline divider below the row (for stacked lists). */
  withDivider?: boolean
  /** No space above or below: the stack the row sits in sets the gap. */
  compact?: boolean
}

/**
 * The first line of every row is this tall (FE-623): the height of the small
 * pill a value can be (When, Categories). A row whose value is plain text is
 * then as tall as a row whose value is a pill, and the icon, the label and
 * the value's first line share one centre line.
 */
const FIRST_LINE_H = '26px'

export function DetailRow({
  icon,
  label,
  children,
  subLine,
  withDivider = false,
  compact = false,
}: DetailRowProps) {
  return (
    <HStack
      align="flex-start"
      gap={3}
      py={compact ? 0 : 3}
      borderBottomWidth={withDivider ? '1px' : '0'}
      borderColor="border.default"
    >
      <Box
        aria-hidden
        display="inline-flex"
        alignItems="center"
        justifyContent="center"
        flexShrink={0}
        w="20px"
        h={FIRST_LINE_H}
        color="text.muted"
      >
        {icon}
      </Box>
      {label ? (
        <Box
          minW="84px"
          flexShrink={0}
          minH={FIRST_LINE_H}
          display="flex"
          alignItems="center"
        >
          <Text fontSize="sm" color="text.muted" fontWeight={500}>
            {label}
          </Text>
        </Box>
      ) : null}
      <Stack gap={0.5} flex="1" minW={0}>
        {/* The value keeps its own inline flow inside the centred line. */}
        <Box
          minH={FIRST_LINE_H}
          display="flex"
          alignItems="center"
          fontSize="sm"
          fontWeight={500}
          color="text.default"
        >
          <Box flex="1" minW={0}>
            {children}
          </Box>
        </Box>
        {subLine ? (
          <Text fontSize="sm" color="text.muted" fontWeight={400}>
            {subLine}
          </Text>
        ) : null}
      </Stack>
    </HStack>
  )
}
