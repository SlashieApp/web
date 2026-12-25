'use client'

import { Box, HStack, Skeleton, Stack, Text } from '@chakra-ui/react'
import { QuoteStatus } from '@codegen/schema'
import type { ThreadFieldsFragment } from '@codegen/schema'

import { useUserStore } from '@/app/(auth)/store/user'
import { useSummaryLines } from '@/app/(task)/tasks/[slug]/components/summary/TaskSummary'
import { useDateLocale } from '@/app/(task)/tasks/[slug]/components/summary/facts/TaskFacts'
import { TaskStatusPill } from '@/app/(task)/tasks/[slug]/components/ui/TaskStatusPill'
import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { formatTaskBudgetPaymentMethodLabel } from '@/app/(task)/tasks/[slug]/helpers/taskDetailUtils'
import taskBag from '@/app/(task)/tasks/[slug]/i11n.json'
import { TASK_DETAIL_VIEWS } from '@/app/(task)/tasks/[slug]/views'
import { resolveSummaryCopy } from '@/app/(task)/tasks/[slug]/views/resolveSummaryCopy'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { formatOrderAgreedPrice } from '@/utils/orderHelpers'
import { formatPrice } from '@/utils/price'
import { formatTimeSlotLabel } from '@/utils/timeSlots'

import { useMessagesOptional } from '../context/MessagesProvider'
import { SHORT_THREAD, rowPx } from '../helpers/messagesFrame'
import bag from '../i11n.json'
import {
  PIN_VIEWS,
  type PendingPin,
  getBottomPinView,
  getPendingPin,
  getThreadPinView,
} from '../views'
import { QuoteStatusBadge } from './ThreadQuote'
import {
  BookingPinLines,
  NeedsLine,
  PIN_BAND_MIN_H,
  ThreadBookingPin,
  ThreadNeedsButton,
} from './ThreadSheet'

/** The space round what the pin says: less above and below in a short thread. */
const PIN_PADDING = {
  px: rowPx(4, 5),
  py: 2.5,
  css: { [SHORT_THREAD]: { py: 1.5 } },
} as const

/** Rows before "+N more", so the pin stays compact. */
const QUOTE_ROWS = 3

/** A price, lined up in a column. */
function Price({ children }: { children: string }) {
  return (
    <Text
      as="span"
      fontSize="sm"
      fontWeight={600}
      flexShrink={0}
      fontVariantNumeric="tabular-nums"
    >
      {children}
    </Text>
  )
}

type LiveQuote = ReturnType<typeof useTaskDetail>['sortedQuotes'][number]

/** The poster's live quotes, cheapest first: worker, price and status. */
function LiveQuotes({ live }: { live: readonly LiveQuote[] }) {
  const t = useI11n(bag)
  const more = live.length - QUOTE_ROWS
  return (
    <Stack as="ul" gap={1} listStyleType="none">
      {live.slice(0, QUOTE_ROWS).map((quote) => (
        <HStack as="li" key={quote.id} gap={2} minH="24px">
          <Text fontSize="sm" truncate flex={1} minW={0}>
            {quote.worker?.profile?.name?.trim() || t.quote.workerFallback}
          </Text>
          {quote.price ? <Price>{formatPrice(quote.price)}</Price> : null}
          <QuoteStatusBadge status={quote.status} />
        </HStack>
      ))}
      {more > 0 ? (
        <Text as="li" fontSize="xs" color="text.muted">
          {formatMessage(t.pin.more, { count: more })}
        </Text>
      ) : null}
    </Stack>
  )
}

/** The viewer's own quote: price, where it stands, then the times offered. */
function MyQuote() {
  const { myQuote } = useTaskDetail()
  const t = useI11n(bag)
  const locale = useDateLocale()
  if (!myQuote) return null
  const times = myQuote.proposedSlots
    .map((slot) => formatTimeSlotLabel(slot, locale))
    .join(' · ')
  return (
    <Stack gap={0.5}>
      <HStack gap={2} flexWrap="wrap">
        <Text fontSize="sm" fontWeight={500}>
          {t.pin.yourQuote}
        </Text>
        {myQuote.price ? <Price>{formatPrice(myQuote.price)}</Price> : null}
        <QuoteStatusBadge status={myQuote.status} />
      </HStack>
      {times ? (
        <Text fontSize="xs" color="text.muted">
          {times}
        </Text>
      ) : null}
    </Stack>
  )
}

/** A line with a badge on it, which is taller than its words. */
const BADGE_LINE = '26px'

/** What a pin that waits says, in placeholders on the lines it will have. */
function PinSkeletonLines({
  pending,
  name,
}: {
  pending: PendingPin
  /** The other person, whom a request names. */
  name: string
}) {
  const summary = useI11n(taskBag).summary
  const words = <Skeleton h="16px" w="40%" borderRadius="md" />
  const line = (
    <HStack gap={2} minH={BADGE_LINE} w="full">
      <Skeleton h="22px" w="72px" borderRadius="full" />
      {words}
    </HStack>
  )
  const smallLine = <Text fontSize="xs">&nbsp;</Text>

  if (pending.kind === 'quotes') {
    const rows = Math.min(pending.count, QUOTE_ROWS)
    return (
      <>
        {line}
        <Stack gap={1}>
          {Array.from({ length: rows }, (_, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: placeholders, never reordered
            <HStack key={index} minH={BADGE_LINE}>
              {words}
            </HStack>
          ))}
          {pending.count > QUOTE_ROWS ? smallLine : null}
        </Stack>
      </>
    )
  }
  if (pending.kind === 'myQuote') {
    return (
      <Stack gap={0.5}>
        {line}
        {smallLine}
      </Stack>
    )
  }
  if (pending.kind === 'booking' && pending.needs) {
    // Its own words, unseen: on a phone they can take two lines.
    const headline = resolveSummaryCopy(
      TASK_DETAIL_VIEWS[pending.needs].headline,
      { count: 0, budgetType: 'none', amount: '', unit: '', name, time: '' },
      summary,
    )
    return (
      // On the right, the chevron's room.
      <HStack pr={7}>
        <BookingPinLines
          when={line}
          need={
            <Skeleton>
              <NeedsLine need={{ headline: headline ?? '' }} chevron={false} />
            </Skeleton>
          }
        />
      </HStack>
    )
  }
  return line
}

/** As tall as the pin that takes its place, so nothing under it moves (FE-747). */
function PinSkeleton() {
  const { taskId } = useTaskDetail()
  const meId = useUserStore((s) => s.me?.id ?? null)
  // The inbox's row of this thread: what is known before the task has loaded.
  const thread = useMessagesOptional()?.threads.find(
    (row) => row.task?.id === taskId,
  )
  const pending = getPendingPin(thread, meId)
  if (!pending) return null
  return (
    <Stack
      gap={1.5}
      justify="center"
      {...PIN_PADDING}
      css={[PIN_PADDING.css, pending.kind === 'booking' && PIN_BAND_MIN_H]}
      borderBottomWidth="1px"
      borderColor="border.default"
      aria-hidden
      data-thread-pin-loading={pending.kind}
    >
      <PinSkeletonLines
        pending={pending}
        name={thread?.otherParty?.name ?? ''}
      />
    </Stack>
  )
}

/**
 * The top pin under a task thread's header (Thread screen v2): the live
 * quote(s) before a booking (the poster's, or a worker's own), once someone
 * is booked the status and the booked time (FE-543, one flat band since
 * FE-567: it opens the booking's sheet, with a "Needs you" line when
 * something needs the viewer), then the last status.
 * Before a booking, what needs the viewer (an invitation to quote) is a line
 * under the status that opens the sheet. Renders inside the thread's
 * `TaskDetailProvider` and reads task detail's own view.
 */
export function ThreadPin({
  attention,
}: {
  attention: ThreadFieldsFragment['attention']
}) {
  const { view, task, error, sortedQuotes } = useTaskDetail()
  const t = useI11n(bag)
  const taskView = TASK_DETAIL_VIEWS[view]
  const lines = useSummaryLines(taskView)
  const pinView = getThreadPinView(view)

  if (view === 'loading') return error ? null : <PinSkeleton />
  if (!task || !pinView) return null

  const config = PIN_VIEWS[pinView]
  // The bottom pin says what needs you; don't say it twice.
  const asking = getBottomPinView({ attention, view }) != null
  const headline = config.headline && !asking ? lines.headline : null
  // Task detail sorts the poster's quotes cheapest first.
  const live = sortedQuotes.filter(
    (quote) => quote.status === QuoteStatus.Pending,
  )
  const cheapest = live.length > 1 ? live[0].price : null
  const summary =
    config.facts === 'quotes'
      ? [
          t.pin.liveQuotes,
          cheapest
            ? formatMessage(t.pin.cheapest, { price: formatPrice(cheapest) })
            : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : headline
  const pill =
    config.pill && taskView.pill ? (
      <TaskStatusPill status={taskView.pill} size="sm" />
    ) : null

  // Booked: one flat band, the status and when the job is, which opens the
  // booking's sheet (FE-543; flat, no card inside, since FE-567).
  if (config.facts === 'booking') {
    return (
      <Box
        data-thread-pin={pinView}
        bg="bg.surface"
        borderBottomWidth="1px"
        borderColor="border.default"
        aria-live="polite"
      >
        <ThreadBookingPin
          attention={attention}
          pill={pill}
          padding={PIN_PADDING}
        />
      </Box>
    )
  }

  return (
    <Stack
      data-thread-pin={pinView}
      gap={1.5}
      {...PIN_PADDING}
      bg="bg.surface"
      borderBottomWidth="1px"
      borderColor="border.default"
      aria-live="polite"
    >
      {pill || summary ? (
        <HStack columnGap={2} rowGap={1} flexWrap="wrap">
          {pill}
          {summary ? (
            <Text fontSize="sm" fontWeight={500}>
              {summary}
            </Text>
          ) : null}
        </HStack>
      ) : null}
      {config.facts === 'quotes' ? <LiveQuotes live={live} /> : null}
      {config.facts === 'myQuote' ? <MyQuote /> : null}
      {asking ? <ThreadNeedsButton attention={attention} /> : null}
    </Stack>
  )
}
