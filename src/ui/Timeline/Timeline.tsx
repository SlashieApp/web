'use client'

import { Box, Flex, Heading, Stack } from '@chakra-ui/react'
import type { ReactNode } from 'react'

/**
 * SDL Timeline (FE-638): headed groups down a left line, a dot per group.
 * The task page's summary uses it: Location, Task, When, Budget. A summary
 * of what something is, read top to bottom; not a stepper (see `Stepper` for
 * progress through steps).
 *
 * - The dot is a green 400 fill (8px). The line between dots is a neutral
 *   hairline (`border.default`): green 400 is never a thin line.
 * - The heading is the group's label (an `h3` by default), in the same type
 *   as a `DetailRow` label.
 * - `action` sits at the heading's right: one small control, such as a pencil.
 *   It may be 44 tall; it overhangs the heading row and does not make the
 *   row taller.
 * - The last group draws no line below its dot.
 */

/** The heading row: one line of small text, and the dot's centre line. */
const HEADING_H = 24
const DOT = 8
/** The column the dot and the line sit in. */
const RAIL_W = 16
const LINE_W = 2
/** Between the rail and the group's words. */
const RAIL_GAP = 8

export type TimelineProps = {
  children: ReactNode
  /** Names the list for a screen reader when the card's heading does not. */
  'aria-label'?: string
}

export function Timeline({ children, ...rest }: TimelineProps) {
  return (
    <Stack
      as="ul"
      gap={0}
      m={0}
      p={0}
      listStyleType="none"
      data-timeline
      {...rest}
    >
      {children}
    </Stack>
  )
}

export type TimelineGroupProps = {
  heading: string
  /** The heading's level. `h3` under a card's `h2`. */
  headingAs?: 'h2' | 'h3' | 'h4'
  /** One small control at the heading's right (a pencil). */
  action?: ReactNode
  children: ReactNode
}

export function TimelineGroup({
  heading,
  headingAs = 'h3',
  action,
  children,
}: TimelineGroupProps) {
  return (
    <Box
      as="li"
      data-timeline-group
      position="relative"
      pl={`${RAIL_W + RAIL_GAP}px`}
      pb={5}
      // From this dot's centre to the next one's.
      _before={{
        content: '""',
        position: 'absolute',
        left: `${(RAIL_W - LINE_W) / 2}px`,
        top: `${HEADING_H / 2}px`,
        bottom: `-${HEADING_H / 2}px`,
        width: `${LINE_W}px`,
        bg: 'border.default',
      }}
      _last={{ pb: 0, _before: { display: 'none' } }}
    >
      <Box
        aria-hidden
        position="absolute"
        left={`${(RAIL_W - DOT) / 2}px`}
        top={`${(HEADING_H - DOT) / 2}px`}
        boxSize={`${DOT}px`}
        borderRadius="full"
        bg="action.primary"
      />
      <Flex align="center" justify="space-between" gap={2} h={`${HEADING_H}px`}>
        <Heading
          as={headingAs}
          fontSize="sm"
          fontWeight={500}
          lineHeight="short"
          color="text.muted"
          minW={0}
        >
          {heading}
        </Heading>
        {action ? (
          <Box flexShrink={0} display="flex" alignItems="center">
            {action}
          </Box>
        ) : null}
      </Flex>
      {children}
    </Box>
  )
}
