'use client'

import { HStack, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { SHORT_MQ } from '@/theme/breakpoints'
import { hitAreaOverlayCss, sdlEyebrow, sdlFigure } from '@/theme/styles'
import { Button, Link } from '@ui'

export type TaskDetailSplitCtaProps = {
  eyebrow: string
  /** Headline figure (e.g. `£500`). */
  value: ReactNode
  /** Muted line beside the value (e.g. `Fixed price · Cash`). */
  meta?: ReactNode
  /** One muted line under the value, such as who asked for the quote. */
  note?: ReactNode
  /** The button on the right. `href` navigates; `onClick` runs in place. */
  action?: { label: string; href?: string; onClick?: () => void }
  /** Stretch to the container (compact pin). */
  fullWidth?: boolean
  /**
   * Floats over the page (the phone's pinned bar), so it keeps the overlay
   * shadow. When false (desktop, beside the title) it is flat with a hairline,
   * as Home's inline controls are (FE-524).
   */
  raised?: boolean
}

/**
 * The action's button: a pill, as every button is. It is 36 tall, so the text
 * beside it has room on a small phone, and 44 to tap.
 */
const ACTION = {
  variant: 'primary',
  size: 'sm',
  h: '36px',
  flexShrink: 0,
  css: hitAreaOverlayCss,
} as const

/** Pinned on a short window (a phone held sideways) it is 8px inside, not 12. */
const PINNED_CSS = { [`@media ${SHORT_MQ}`]: { padding: 2 } } as const
/** And it has no room for the note: a screen reader still says it. */
const PINNED_NOTE_CSS = { [`@media ${SHORT_MQ}`]: { srOnly: true } } as const

/**
 * The main action with its context: a label, then the value with its detail
 * beside it (under it when there is no room), and the action's button on the
 * right. The same card as the app's `TaskDetailPinCard` (FE-684), to the
 * pixel: change both together.
 */
export function TaskDetailSplitCta({
  eyebrow,
  value,
  meta,
  note,
  action,
  fullWidth = false,
  raised = true,
}: TaskDetailSplitCtaProps) {
  return (
    <HStack
      gap={3}
      w={fullWidth ? 'full' : 'fit-content'}
      maxW="full"
      minW={0}
      p={3}
      bg="bg.surface"
      borderRadius="lg"
      boxShadow={raised ? 'e3' : 'none'}
      // The shadow carries its own ring: the border stays for the size, clear.
      borderWidth="1px"
      borderColor={raised ? 'transparent' : 'border.default'}
      css={raised ? PINNED_CSS : undefined}
    >
      <Stack gap={0.5} flex="1 1 auto" minW={0}>
        <Text {...sdlEyebrow} truncate>
          {eyebrow}
        </Text>
        <HStack
          columnGap={2}
          rowGap={0}
          align="baseline"
          flexWrap="wrap"
          minW={0}
        >
          <Text
            fontSize="md"
            {...sdlFigure}
            color="text.default"
            lineHeight="shorter"
            minW={0}
            truncate
          >
            {value}
          </Text>
          {meta ? (
            <Text
              fontSize="sm"
              color="text.muted"
              lineHeight="moderate"
              minW={0}
              // Contact details (phone · email) wrap rather than clip (FE-271).
              overflowWrap="anywhere"
            >
              {meta}
            </Text>
          ) : null}
        </HStack>
        {note ? (
          <Text
            fontSize="xs"
            color="text.muted"
            lineHeight="moderate"
            css={raised ? PINNED_NOTE_CSS : undefined}
          >
            {note}
          </Text>
        ) : null}
      </Stack>
      {action?.href ? (
        <Button asChild {...ACTION}>
          <Link href={action.href} _hover={{ textDecoration: 'none' }}>
            {action.label}
          </Link>
        </Button>
      ) : action ? (
        <Button {...ACTION} onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </HStack>
  )
}
