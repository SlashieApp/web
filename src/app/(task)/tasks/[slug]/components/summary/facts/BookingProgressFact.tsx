'use client'

import { HStack, Stack, Text } from '@chakra-ui/react'
import { type ReactNode, useState } from 'react'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure, sdlMotion } from '@/theme/styles'
import { formatDate } from '@/utils/dashboardHelpers'
import {
  type OrderItem,
  formatOrderInvoiceTotal,
  orderBookedDatetime,
  orderInvoiceState,
} from '@/utils/orderHelpers'
import { formatTimeSlotLabel } from '@/utils/timeSlots'
import { Badge, StageBar } from '@ui'

import { useTaskDetail } from '../../../context/TaskDetailProvider'
import {
  BOOKING_STAGES,
  bookingFigure,
  bookingStage,
} from '../../../helpers/bookingProgress'
import { taskDetailTimeChip } from '../../../helpers/taskDetailMetaTags'
import bag from '../../../i11n.json'
import { useClientNow, useDateLocale } from './TaskFacts'

/**
 * The card's one large figure: 24/30, as a figure (600, tabular). Too long
 * for the line, it breaks between the date and the time, never inside a time
 * ("下午 / 05:00").
 */
function LeadFigure({ children }: { children: ReactNode }) {
  return (
    <Text
      {...sdlFigure}
      fontSize="24px"
      lineHeight="30px"
      letterSpacing="-0.02em"
      color="text.default"
      wordBreak="keep-all"
      textWrap="balance"
    >
      {children}
    </Text>
  )
}

/**
 * When the job is, and how soon once it is close. Not while the worker is on
 * the way (FE-718): the line above says when they are due.
 */
function BookedTimeLead({ order }: { order: OrderItem }) {
  const t = useI11n(bag)
  const locale = useDateLocale()
  const { now, known } = useClientNow()
  const chip = taskDetailTimeChip(
    { datetime: orderBookedDatetime(order) },
    t.meta,
    now,
    locale,
  )
  return (
    <HStack columnGap={3} rowGap={1} flexWrap="wrap">
      <LeadFigure>
        {formatTimeSlotLabel(
          { start: order.bookedStart, end: order.bookedEnd },
          locale,
        )}
      </LeadFigure>
      {known && chip.countdown && !order.onTheWay ? (
        <Badge variant={chip.tone} shape="pill" dot>
          {chip.countdown}
        </Badge>
      ) : null}
    </HStack>
  )
}

/** What the invoice asks for, and when it was sent or marked paid. */
function InvoiceTotalLead({ order }: { order: OrderItem }) {
  const t = useI11n(bag)
  const locale = useDateLocale()
  const { invoice } = order
  if (!invoice) return null
  const state = orderInvoiceState(order)
  return (
    <Stack gap={0.5}>
      <HStack columnGap={3} rowGap={1} flexWrap="wrap">
        <LeadFigure>{formatOrderInvoiceTotal(order)}</LeadFigure>
        {state === 'paid' ? (
          <Badge variant="success" shape="pill">
            {t.invoice.paid}
          </Badge>
        ) : null}
        {invoice.dispute ? (
          <Badge variant="warning" shape="pill">
            {t.invoice.disputed}
          </Badge>
        ) : null}
      </HStack>
      <Text fontSize="sm" color="text.muted" lineHeight="short">
        {invoice.paidAt
          ? formatMessage(t.invoice.paidOn, {
              date: formatDate(invoice.paidAt, locale),
            })
          : formatMessage(t.booking.invoiceSentOn, {
              date: formatDate(invoice.sentAt, locale),
            })}
      </Text>
    </Stack>
  )
}

/**
 * How far the booking has got (FE-682, Ryan 22 Dec 2026), right under its
 * headline: one large figure, the booked time and then the invoice total once
 * it is sent, over a bar with the four stages. The groups below do not repeat
 * the figure. Both sides see the same.
 *
 * It changes in place while the page is open: the new figure fades in over
 * 200ms and the next stage fills. Nothing moves when the page first shows it,
 * or under reduced motion.
 */
export function BookingProgressFact() {
  const { myOrder } = useTaskDetail()
  const t = useI11n(bag)
  const { now } = useClientNow()
  const stage = bookingStage(myOrder, now)
  const figure = bookingFigure(myOrder)
  const [shownFirst] = useState(figure)
  if (!myOrder || !stage || !figure) return null

  return (
    <Stack gap={4} data-fact="progress" data-stage={stage}>
      <Stack
        key={figure}
        gap={0}
        css={
          figure === shownFirst
            ? undefined
            : {
                animation: `step-in-fade ${sdlMotion.duration.moderate} ${sdlMotion.easing.standard}`,
                '@media (prefers-reduced-motion: reduce)': {
                  animation: 'none',
                },
              }
        }
      >
        {figure === 'invoiceTotal' ? (
          <InvoiceTotalLead order={myOrder} />
        ) : (
          <BookedTimeLead order={myOrder} />
        )}
      </Stack>
      <StageBar
        aria-label={t.booking.progress}
        stages={BOOKING_STAGES.map((key) =>
          key === 'jobDay' && myOrder.onTheWay
            ? t.booking.stages.onTheWay
            : t.booking.stages[key],
        )}
        current={BOOKING_STAGES.indexOf(stage)}
      />
    </Stack>
  )
}
