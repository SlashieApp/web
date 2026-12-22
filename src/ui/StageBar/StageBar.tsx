'use client'

import { Box, Grid, Text } from '@chakra-ui/react'

import { sdlMotion } from '@/theme/styles'

export type StageBarProps = {
  /** The stages' names, in order. Three or four short ones, one line each. */
  stages: readonly string[]
  /** The stage it is at now, from 0. It and the ones before it are filled. */
  current: number
  /** What the bar is about, for a screen reader. */
  'aria-label': string
}

/**
 * SDL StageBar (FE-682): how far something has got through a few named
 * stages, read at a glance. A booking uses it: Booked, Job day, Invoice sent,
 * Paid. It says where things stand; it is not something to press (`Stepper`
 * is for moving through steps, `ProgressBar` for a share of a whole).
 *
 * - A 6px segment per stage. A filled one is green 400, as `ProgressBar`'s
 *   fill is; one still to come is the hairline's grey.
 * - The colour is not the only sign: the stage it is at has its name in ink
 *   at 500 and is the list's current step.
 * - When it moves on, the next segment fills from the left in 200ms. Nothing
 *   moves when it first shows, or under reduced motion.
 */
export function StageBar({ stages, current, ...rest }: StageBarProps) {
  return (
    <Grid
      as="ol"
      m={0}
      p={0}
      listStyleType="none"
      templateColumns={`repeat(${stages.length}, minmax(0, 1fr))`}
      gap={1.5}
      data-stage-bar=""
      {...rest}
    >
      {stages.map((name, index) => {
        const reached = index <= current
        const now = index === current
        return (
          <Box
            as="li"
            key={name}
            minW={0}
            aria-current={now ? 'step' : undefined}
            data-reached={reached ? '' : undefined}
          >
            <Box
              aria-hidden
              h="6px"
              borderRadius="full"
              bg="border.default"
              overflow="hidden"
            >
              <Box
                h="full"
                borderRadius="full"
                bg="action.primary"
                transformOrigin="left center"
                transform={reached ? 'scaleX(1)' : 'scaleX(0)'}
                transitionProperty="transform"
                transitionDuration={sdlMotion.duration.moderate}
                transitionTimingFunction={sdlMotion.easing.standard}
                css={{
                  '@media (prefers-reduced-motion: reduce)': {
                    transition: 'none',
                  },
                }}
              />
            </Box>
            <Text
              mt={1.5}
              fontSize="xs"
              lineHeight="short"
              fontWeight={now ? 500 : 400}
              color={now ? 'text.default' : 'text.muted'}
              textWrap="balance"
            >
              {name}
            </Text>
          </Box>
        )
      })}
    </Grid>
  )
}
