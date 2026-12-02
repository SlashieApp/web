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
 * invoice for the worker, Dispute invoice for the customer. The main one is
 * the primary button (`invoiceActions` orders them). Each opens its dialog,
 * which the task's provider holds (`openInvoiceDialog`), so it is the same
 * dialog wherever it is opened from. Task detail's summary draws the buttons
 * small in a row; the Messages thread's sheet draws them at full width
 * (`full`) in its stack of actions. Nothing when the viewer can do nothing
 * with the invoice. It returns a fragment, so the caller lays the buttons out.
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
          // Disputing is never the page's main action: it stays quiet.
          variant={
            index === 0 && action !== 'dispute' ? 'primary' : 'secondary'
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
