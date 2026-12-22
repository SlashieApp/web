'use client'

import { useI11n } from '@/i18n/useI11n'
import { Button } from '@ui'

import { useTaskDetail } from '../../context/TaskDetailProvider'
import {
  type InvoiceActionKind,
  invoiceActions,
  invoiceSendLabel,
} from '../../helpers/invoiceActions'
import bag from '../../i11n.json'

/**
 * The invoice's buttons (FE-641): Send invoice, Mark as paid and Change
 * invoice for the worker, Dispute invoice for the customer (`invoiceActions`
 * orders them). Each opens its dialog, which the task's provider holds
 * (`openInvoiceDialog`), so it is the same dialog wherever it is opened from.
 * The Messages thread draws them at full width (`full`) in its stack of
 * actions, the main one green. Task detail's summary draws them small in a
 * row, all outlined: the page's main button is already the same action in
 * green (FE-684). Nothing when the viewer can do nothing with the invoice. It
 * returns a fragment, so the caller lays the buttons out.
 */
export function InvoiceActions({ full = false }: { full?: boolean }) {
  const { myOrder, permissions, orderActionPending, openInvoiceDialog } =
    useTaskDetail()
  const inv = useI11n(bag).invoice
  const actions = invoiceActions(myOrder, !permissions.isFrozen)
  if (!myOrder || actions.length === 0) return null

  const busy = orderActionPending != null
  const labels: Record<InvoiceActionKind, string> = {
    send: inv[invoiceSendLabel(myOrder)],
    paid: inv.markPaid,
    dispute: inv.dispute,
  }

  return (
    <>
      {actions.map((action, index) => (
        <Button
          key={action}
          type="button"
          size={full ? 'form' : 'sm'}
          w={full ? 'full' : undefined}
          // Disputing is never the main action: it stays quiet.
          variant={
            full && index === 0 && action !== 'dispute'
              ? 'primary'
              : 'secondary'
          }
          disabled={busy}
          data-invoice-action={action}
          onClick={() => openInvoiceDialog(action)}
        >
          {labels[action]}
        </Button>
      ))}
    </>
  )
}
