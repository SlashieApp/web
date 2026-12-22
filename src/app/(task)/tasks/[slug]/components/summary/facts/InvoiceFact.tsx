'use client'

import { Box, HStack, Stack, Text, Wrap } from '@chakra-ui/react'

import { taskPaymentBag } from '@/app/(task)/helpers/taskPayment/taskPayment'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { formatDate } from '@/utils/dashboardHelpers'
import {
  formatOrderInvoiceTotal,
  orderInvoiceState,
} from '@/utils/orderHelpers'
import { Badge } from '@ui'

import { useTaskDetail } from '../../../context/TaskDetailProvider'
import { invoiceActions } from '../../../helpers/invoiceActions'
import { orderCounterpart } from '../../../helpers/taskDetailUtils'
import bag from '../../../i11n.json'
import { InvoiceActions } from '../../invoice/InvoiceActions'
import { AmountRow } from './TaskFacts'

/**
 * The worker's invoice (FE-641), under the summary's "Invoice" heading: the
 * total as a totals line, how to pay, the note, where it stands (sent,
 * disputed with the customer's reason, or paid), then what this viewer can do
 * with it (`InvoiceActions`; the Messages sheet passes `actions={false}` and
 * draws them at its foot). The worker changes it or marks it paid; the
 * customer disputes it. Last, what an invoice is here: a payment request
 * between the two of them.
 *
 * `total={false}`: the total, its date and where it stands already lead the
 * card with the stage bar (`BookingProgressFact`, FE-682), so they are not
 * said again here.
 */
export function InvoiceFact({
  actions = true,
  total = true,
}: {
  actions?: boolean
  total?: boolean
}) {
  const { task, myOrder, me, permissions } = useTaskDetail()
  const t = useI11n(bag)
  const inv = t.invoice
  const payment = useI11n(taskPaymentBag)
  const dateLocale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  const state = orderInvoiceState(myOrder)
  if (!task || !myOrder?.invoice || !state) return null

  const { invoice } = myOrder
  const other = orderCounterpart(task, myOrder, permissions.isOwner, t)
  // The worker's own name on their copy, the worker's name on the customer's.
  const workerName = permissions.isOwner
    ? other.name
    : me?.profile?.name?.trim() || t.fallbackWorker
  const hasActions = invoiceActions(myOrder, !permissions.isFrozen).length > 0

  return (
    <Stack gap={2} data-fact="invoice" data-invoice-state={state}>
      {total ? (
        <AmountRow
          label={inv.total}
          amount={formatOrderInvoiceTotal(myOrder)}
          detail={
            invoice.paidAt
              ? formatMessage(inv.paidOn, {
                  date: formatDate(invoice.paidAt, dateLocale),
                })
              : formatMessage(inv.sent, {
                  date: formatDate(invoice.sentAt, dateLocale),
                })
          }
          strong
        />
      ) : null}
      <Wrap gap={1.5} align="center">
        {total && state === 'paid' ? (
          <Badge variant="success" shape="pill">
            {inv.paid}
          </Badge>
        ) : null}
        {total && invoice.dispute ? (
          <Badge variant="warning" shape="pill">
            {inv.disputed}
          </Badge>
        ) : null}
        {invoice.paymentMethods.map((method) => (
          <Badge key={method} variant="neutral" shape="pill">
            {payment.method[method]}
          </Badge>
        ))}
      </Wrap>
      {invoice.note ? (
        <Text fontSize="sm" color="text.default" whiteSpace="pre-wrap">
          {invoice.note}
        </Text>
      ) : null}
      {invoice.dispute ? (
        <Box
          p={3}
          borderRadius="md"
          borderWidth="1px"
          borderColor="border.default"
          bg="bg.subtle"
          data-invoice-dispute
        >
          <Text fontSize="sm" fontWeight={500} color="text.muted">
            {permissions.isOwner
              ? inv.yourReason
              : formatMessage(inv.theirReason, { name: other.name })}
          </Text>
          <Text fontSize="sm" color="text.default" whiteSpace="pre-wrap">
            {invoice.dispute.reason}
          </Text>
        </Box>
      ) : null}
      {actions && hasActions ? (
        <HStack gap={2} flexWrap="wrap" pt={1}>
          <InvoiceActions />
        </HStack>
      ) : null}
      <Text fontSize="xs" color="text.muted" data-invoice-note>
        {formatMessage(inv.note, { name: workerName })}
      </Text>
    </Stack>
  )
}
