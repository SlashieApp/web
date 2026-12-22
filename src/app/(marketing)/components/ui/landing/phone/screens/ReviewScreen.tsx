'use client'

import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { LuStar } from 'react-icons/lu'

import type { PhoneCopy } from '../phoneCopy'
import { CompactBar, Hotspot } from '../phoneParts'
import { useDemoBeat, useTypewriter } from '../useDemoBeat'
import { FlowAction, FlowField, FlowShell, ResultHead } from './stepFlowParts'
import { TaskAppBar } from './taskPageParts'

/**
 * Asking (the visitor acts here), the five stars given and a comment being
 * typed, Post review being pressed, then the finished job's page with the
 * review on it.
 */
type Phase = 'stars' | 'rated' | 'posting' | 'done'

/** Long enough for the comment to be typed out. */
const POSTING_MS = 2400
const DONE_MS = 2850

/** Five stars, `filled` of them green (the app's rating), each filling in turn. */
function StarRow({
  filled,
  size,
  wide = false,
}: {
  filled: number
  size: number
  /** Across the whole width, as the form's stars are. */
  wide?: boolean
}) {
  return (
    <HStack
      gap={wide ? 0 : '4px'}
      w={wide ? 'full' : undefined}
      justify={wide ? 'space-between' : undefined}
      data-stars={filled}
    >
      {[0, 1, 2, 3, 4].map((n) => {
        const on = n < filled
        return (
          <Box
            key={n}
            display="inline-flex"
            color={on ? 'action.primary' : 'border.strong'}
            transition={`color 200ms ease-out ${n * 90}ms`}
            css={{
              '& svg': {
                fill: on ? 'currentColor' : 'transparent',
                transition: `fill 200ms ease-out ${n * 90}ms`,
              },
            }}
            aria-hidden
          >
            <LuStar size={size} />
          </Box>
        )
      })}
    </HStack>
  )
}

/**
 * Leaving a review, as the app's one-screen form does it: the visitor gives
 * five stars, a few words are typed under them, Post review (grey until then)
 * is pressed, and the screen lands on the finished job's page with "Your
 * review" on it. `compact` is the cropped phone's layout.
 */
export function ReviewScreen({
  copy,
  active,
  intro,
  compact = false,
}: {
  copy: PhoneCopy
  active: boolean
  intro?: boolean
  compact?: boolean
}) {
  const { done, trigger, reduced } = useDemoBeat(active, intro)
  const [phase, setPhase] = useState<Phase>('stars')
  const f = copy.review.flow
  const task = copy.tasks.hedge
  const text = useTypewriter(f.text, phase === 'rated', reduced, 600)

  useEffect(() => {
    if (!done) {
      setPhase('stars')
      return
    }
    if (reduced) {
      setPhase('done')
      return
    }
    setPhase('rated')
    const timers = [
      window.setTimeout(() => setPhase('posting'), POSTING_MS),
      window.setTimeout(() => setPhase('done'), DONE_MS),
    ]
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [done, reduced])

  if (phase === 'done') {
    const yours = (
      <Stack
        gap={compact ? '4px' : '8px'}
        p={compact ? '10px' : '16px'}
        borderWidth="1px"
        borderColor="border.default"
        borderRadius="12px"
        data-your-review=""
      >
        <HStack justify="space-between" gap="8px">
          <Text
            fontSize={compact ? '12px' : '14px'}
            lineHeight={compact ? '16px' : '20px'}
            fontWeight={500}
          >
            {f.yours}
          </Text>
          <StarRow filled={5} size={compact ? 12 : 16} />
        </HStack>
        <Text
          fontSize={compact ? '12px' : '14px'}
          lineHeight={compact ? '17px' : '21px'}
          color="text.muted"
          lineClamp={compact ? 1 : 3}
        >
          {f.text}
        </Text>
        {compact ? null : (
          <Box
            alignSelf="flex-start"
            h="36px"
            px="14px"
            mt="4px"
            borderRadius="full"
            borderWidth="1px"
            borderColor="border.strong"
            display="flex"
            alignItems="center"
            fontSize="14px"
            fontWeight={500}
          >
            {f.edit}
          </Box>
        )}
      </Stack>
    )
    if (compact) {
      return (
        <Box position="absolute" inset={0} bg="bg.surface" data-reviewed="">
          <CompactBar icon="back" title={task.title} sub={f.completed} />
          <Stack
            gap="10px"
            px="12px"
            pt="10px"
            css={{
              animation: 'fade-rise 380ms cubic-bezier(0.2, 0, 0, 1) both',
            }}
          >
            <ResultHead
              pill={f.completed}
              tone="neutral"
              headline={f.completedHeadline}
              compact
            />
            {yours}
          </Stack>
        </Box>
      )
    }
    return (
      <Box position="absolute" inset={0} bg="bg.surface" data-reviewed="">
        <TaskAppBar title={task.title} />
        <Stack
          gap="20px"
          px="16px"
          pt="20px"
          css={{ animation: 'fade-rise 380ms cubic-bezier(0.2, 0, 0, 1) both' }}
        >
          <ResultHead
            pill={f.completed}
            tone="neutral"
            headline={f.completedHeadline}
            subline={f.completedSubline}
          />
          {yours}
        </Stack>
      </Box>
    )
  }

  const rated = phase !== 'stars'
  return (
    <FlowShell
      title={f.header}
      caption={task.title}
      heading={f.question}
      description={task.title}
      stepKey="form"
      compact={compact}
      action={
        <FlowAction
          label={f.submit}
          arrow={false}
          waiting={!rated}
          pressing={phase === 'posting'}
          compact={compact}
        />
      }
    >
      <Stack gap={compact ? '4px' : '8px'}>
        <Hotspot
          label={f.rate}
          onPress={trigger}
          pulse={!done}
          borderRadius="12px"
          w="full"
          px="8px"
          py={compact ? '4px' : '8px'}
        >
          <StarRow filled={rated ? 5 : 0} size={compact ? 28 : 34} wide />
        </Hotspot>
        <Text
          fontSize={compact ? '12px' : '14px'}
          lineHeight={compact ? '16px' : '20px'}
          color="text.muted"
        >
          {rated ? f.rated : f.hint}
        </Text>
      </Stack>
      {rated ? (
        <Box
          css={{ animation: 'fade-rise 320ms cubic-bezier(0.2, 0, 0, 1) both' }}
        >
          <FlowField
            label={f.commentLabel}
            value={text}
            tall
            compact={compact}
          />
        </Box>
      ) : null}
    </FlowShell>
  )
}
