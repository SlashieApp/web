'use client'

import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import { useEffect, useState } from 'react'

import type { PhoneCopy } from '../phoneCopy'
import { CompactBar, Hotspot } from '../phoneParts'
import { useDemoBeat } from '../useDemoBeat'
import {
  FlowAction,
  FlowAmount,
  FlowDays,
  FlowField,
  FlowShell,
  ResultHead,
  ResultRow,
} from './stepFlowParts'
import { PinnedAction, PinnedBar, TaskAppBar } from './taskPageParts'

/** The form, Send being pressed, then the task page with the quote sent. */
type Phase = 'form' | 'sending' | 'sent'

const SENT_MS = 450

/**
 * Sending a quote, as the app's one-screen form does it: the price (with how
 * it compares with the customer's budget), a day and a time, and one button
 * that says what it sends. The visitor presses it, and the screen lands on the
 * task's page: "Quote sent". `compact` is the cropped phone's layout.
 */
export function WorkerQuoteScreen({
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
  const [phase, setPhase] = useState<Phase>('form')
  const f = copy.worker.flow
  const task = copy.tasks.wardrobe

  useEffect(() => {
    if (!done) {
      setPhase('form')
      return
    }
    if (reduced) {
      setPhase('sent')
      return
    }
    setPhase('sending')
    const timer = window.setTimeout(() => setPhase('sent'), SENT_MS)
    return () => window.clearTimeout(timer)
  }, [done, reduced])

  if (phase === 'sent') {
    const rows = (
      <>
        <ResultRow
          label={f.yourQuote}
          value={f.price}
          strong
          compact={compact}
        />
        <ResultRow label={f.proposedTimes} value={f.slot} compact={compact} />
      </>
    )
    if (compact) {
      return (
        <Box position="absolute" inset={0} bg="bg.surface" data-quote-sent="">
          <CompactBar icon="back" title={task.title} sub={f.open} />
          <Stack
            gap="8px"
            px="12px"
            pt="10px"
            css={{
              animation: 'fade-rise 380ms cubic-bezier(0.2, 0, 0, 1) both',
            }}
          >
            <ResultHead
              pill={f.open}
              headline={f.sentHeadline}
              subline={f.sentSubline}
              compact
            />
            <Box>{rows}</Box>
          </Stack>
        </Box>
      )
    }
    return (
      <Box position="absolute" inset={0} bg="bg.surface" data-quote-sent="">
        <TaskAppBar title={task.title} />
        <Stack
          gap="20px"
          px="16px"
          pt="20px"
          css={{ animation: 'fade-rise 380ms cubic-bezier(0.2, 0, 0, 1) both' }}
        >
          <ResultHead
            pill={f.open}
            headline={f.sentHeadline}
            subline={f.sentSubline}
          />
          <Box>{rows}</Box>
        </Stack>
        <PinnedBar>
          <PinnedAction>{f.editQuote}</PinnedAction>
        </PinnedBar>
      </Box>
    )
  }

  const button = (
    <FlowAction
      label={f.submit}
      arrow={false}
      pressing={phase === 'sending'}
      compact={compact}
    />
  )
  return (
    <FlowShell
      title={f.header}
      caption={task.title}
      stepKey="form"
      compact={compact}
      // The form shows the task it quotes on above its fields.
      intro={
        <Stack
          gap="4px"
          px="16px"
          py="12px"
          borderBottomWidth="1px"
          borderColor="border.default"
        >
          <Text
            fontSize="16px"
            lineHeight="22px"
            fontWeight={500}
            lineClamp={1}
          >
            {task.title}
          </Text>
          <Text fontSize="14px" lineHeight="20px" color="text.muted">
            {task.when} · {task.area}
          </Text>
        </Stack>
      }
      heading={f.priceTitle}
      action={
        <Hotspot
          label={f.submit}
          onPress={trigger}
          pulse={!done}
          borderRadius="full"
          w="full"
        >
          {button}
        </Hotspot>
      }
    >
      <FlowAmount value={f.price} helper={f.matches} compact={compact} />
      {compact ? null : (
        <Text fontSize="18px" lineHeight="24px" fontWeight={500} mt="12px">
          {f.timesTitle}
        </Text>
      )}
      <FlowDays days={f.days} chosen={f.chosenDate} compact={compact} />
      {compact ? null : (
        <HStack gap="12px" align="start">
          <Box flex={1}>
            <FlowField label={f.startLabel} value={f.start} />
          </Box>
          <Box flex={1}>
            <FlowField label={f.durationLabel} value={f.duration} />
          </Box>
        </HStack>
      )}
    </FlowShell>
  )
}
