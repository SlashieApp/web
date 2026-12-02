'use client'

import { HStack, Stack, Text, Wrap, chakra } from '@chakra-ui/react'
import { useContext } from 'react'
import { LuChevronRight, LuReceiptText } from 'react-icons/lu'

import { taskPaymentBag } from '@/app/(task)/helpers/taskPayment/taskPayment'
import { TaskDetailContext } from '@/app/(task)/tasks/[slug]/context/TaskDetailContext'
import taskBag from '@/app/(task)/tasks/[slug]/i11n.json'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure, sdlFocusRing, sdlMotion } from '@/theme/styles'
import {
  formatOrderInvoiceTotal,
  orderInvoiceState,
} from '@/utils/orderHelpers'
import { Badge } from '@ui'

import bag from '../i11n.json'
import { useThreadSheet } from './ThreadSheetContext'

const CardButton = chakra('button')

const STATE_BADGE = {
  sent: 'neutral',
  disputed: 'warning',
  paid: 'success',
} as const

/**
 * The booking's invoice as a card in the conversation (FE-641), under the
 * newest "Invoice sent" line: the total, where it stands (sent, disputed or
 * paid) and how to pay. The whole card opens the booking in the thread's
 * sheet, which shows the invoice in full with its actions (Mark as paid,
 * Change invoice, Dispute invoice). Earlier "Invoice sent" lines stay lines:
 * a booking has one live invoice, and a new one replaced theirs. Nothing
 * outside a task thread, or once the booking has no invoice.
 */
export function ThreadInvoice() {
  const t = useI11n(bag)
  const inv = useI11n(taskBag).invoice
  const payment = useI11n(taskPaymentBag)
  const sheet = useThreadSheet()
  const myOrder = useContext(TaskDetailContext)?.myOrder ?? null
  const state = orderInvoiceState(myOrder)
  if (!myOrder?.invoice || !state) return null

  const total = formatOrderInvoiceTotal(myOrder)
  const stateLabel = {
    sent: inv.sentBadge,
    disputed: inv.disputed,
    paid: inv.paid,
  }[state]
  const body = (
    <Stack gap={2.5}>
      <HStack gap={3} align="center">
        <chakra.span display="inline-flex" color="text.muted" aria-hidden>
          <LuReceiptText size={18} />
        </chakra.span>
        <Text flex={1} minW={0} fontSize="sm" fontWeight={500}>
          {inv.heading}
        </Text>
        <Text
          as="span"
          flexShrink={0}
          fontSize="17px"
          lineHeight="24px"
          color="text.default"
          {...sdlFigure}
        >
          {total}
        </Text>
      </HStack>
      {/* Room on the right for the chevron. */}
      <Wrap gap={1.5} align="center" pr={sheet ? 6 : 0}>
        <Badge variant={STATE_BADGE[state]} shape="pill">
          {stateLabel}
        </Badge>
        {myOrder.invoice.paymentMethods.map((method) => (
          <Badge key={method} variant="neutral" shape="pill">
            {payment.method[method]}
          </Badge>
        ))}
      </Wrap>
    </Stack>
  )
  const frame = {
    display: 'block',
    w: 'full',
    p: 3,
    textAlign: 'start',
    bg: 'bg.surface',
    borderRadius: 'lg',
    borderWidth: '1px',
    borderColor: 'border.default',
  } as const

  if (!sheet) {
    return (
      <Stack gap={0} data-thread-invoice={state} {...frame}>
        {body}
      </Stack>
    )
  }
  return (
    <CardButton
      type="button"
      data-thread-invoice={state}
      aria-label={formatMessage(t.sheet.openInvoice, {
        total,
        state: stateLabel,
      })}
      onClick={() => sheet.open({ kind: 'booking' })}
      cursor="pointer"
      position="relative"
      transitionProperty="border-color"
      transitionDuration={sdlMotion.duration.moderate}
      css={{
        touchAction: 'manipulation',
        '&:hover': { borderColor: 'border.hover' },
        '&:focus-visible': sdlFocusRing,
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
      {...frame}
    >
      {body}
      <chakra.span
        aria-hidden
        position="absolute"
        right={3}
        bottom={3}
        display="inline-flex"
        color="text.subtle"
      >
        <LuChevronRight size={16} />
      </chakra.span>
    </CardButton>
  )
}
