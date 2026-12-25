'use client'

import { Text } from '@chakra-ui/react'
import type { TaskPaymentMethod } from '@codegen/schema'
import { useState } from 'react'

import {
  TASK_PAYMENT_METHODS,
  taskPaymentBag,
} from '@/app/(task)/helpers/taskPayment/taskPayment'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { focusFirstInvalid } from '@/ui/Modal/focusFirstInvalid'
import { useDialogError } from '@/ui/Modal/useDialogError'
import {
  formatOrderAgreedPrice,
  formatOrderInvoiceTotal,
} from '@/utils/orderHelpers'
import {
  CheckButtonGroup,
  FormField,
  FormStack,
  Input,
  Modal,
  Textarea,
  formControlHelperTextProps,
} from '@ui'

// From the context module, not the provider: the provider mounts these.
import { useTaskDetail } from '../../context/TaskDetailContext'
import type { InvoiceActionKind } from '../../helpers/invoiceActions'
import {
  INVOICE_MAX_SENDS,
  INVOICE_NOTE_MAX,
  INVOICE_REASON_MAX,
  type InvoiceDraft,
  disputeReasonProblem,
  invoiceDraftFor,
  invoiceDraftProblems,
  parseInvoiceAmount,
} from '../../helpers/invoiceForm'
import { orderCounterpart } from '../../helpers/taskDetailUtils'
import bag from '../../i11n.json'

type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The other person on the booking, for the copy. */
function useCounterpartName(): string {
  const { task, myOrder, permissions } = useTaskDetail()
  const t = useI11n(bag)
  return task && myOrder
    ? orderCounterpart(task, myOrder, permissions.isOwner, t).name
    : ''
}

/**
 * The worker sends their invoice, or changes the one sent (FE-641). It is
 * filled in from the booking: the total is the agreed price and the payment
 * methods are the worker's saved ones. They may change the total, the
 * methods and a short note. Under the form: what an invoice is here. Slashie
 * takes and holds no payment, and stores no bank details.
 */
export function SendInvoiceDialog({ open, onOpenChange }: DialogProps) {
  const { myOrder, me, runOrderAction, orderActionPending } = useTaskDetail()
  const t = useI11n(bag)
  const inv = t.invoice
  const payment = useI11n(taskPaymentBag)
  const name = useCounterpartName()
  const [draft, setDraft] = useState<InvoiceDraft | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  // Send or change is decided when the dialog opens. A sent invoice lands while the dialog is still
  // closing, and the title and button must not flip to "Change invoice" on the way out.
  const hasInvoice = Boolean(myOrder?.invoice)
  const [wasOpen, setWasOpen] = useState(open)
  const [changing, setChanging] = useState(hasInvoice)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setChanging(hasInvoice)
  }
  const failure = useDialogError(open)
  if (!myOrder) return null

  const initial = invoiceDraftFor({
    agreedAmount: myOrder.agreedPrice?.amount,
    invoice: myOrder.invoice,
    preferred: me?.worker?.preferredPaymentMethods,
    accepted: myOrder.snapshot?.paymentMethods,
  })
  // Typed values win; until then the form shows the booking's.
  const value = draft ?? initial
  const problems = invoiceDraftProblems(value)
  const error = (problem: keyof typeof inv.errors | undefined) =>
    showErrors && problem ? inv.errors[problem] : undefined
  const atLimit = (myOrder.invoice?.number ?? 0) >= INVOICE_MAX_SENDS
  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) {
      setDraft(null)
      setShowErrors(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={close}
      title={changing ? inv.formTitleChange : inv.formTitle}
      description={formatMessage(atLimit ? inv.limit : inv.formIntro, { name })}
      size="md"
      sheetOnPhones
      cancelLabel={inv.keep}
      submitLabel={changing ? inv.submitChange : inv.submit}
      submitDisabled={atLimit}
      submitLoading={orderActionPending === 'sendInvoice'}
      error={failure.error}
      onSubmit={(form) => {
        const parsed = parseInvoiceAmount(value.amount)
        if ('problem' in parsed || problems.paymentMethods || problems.note) {
          failure.clear()
          setShowErrors(true)
          focusFirstInvalid(form)
          return
        }
        void failure
          .run(() =>
            runOrderAction({
              type: 'sendInvoice',
              amount: parsed.amount,
              note: value.note.trim(),
              paymentMethods: value.paymentMethods,
            }),
          )
          .then((ok) => {
            if (ok) close(false)
          })
      }}
    >
      {atLimit ? null : (
        <FormStack data-invoice-form>
          <FormField
            label={inv.totalLabel}
            helperText={formatMessage(inv.totalHint, {
              amount: formatOrderAgreedPrice(myOrder),
            })}
            errorText={error(problems.amount)}
            required
          >
            <Input
              inputMode="decimal"
              autoComplete="off"
              value={value.amount}
              onChange={(event) =>
                setDraft({ ...value, amount: event.target.value })
              }
            />
          </FormField>
          <CheckButtonGroup
            label={inv.methodsLabel}
            helperText={inv.methodsHint}
            values={value.paymentMethods}
            options={TASK_PAYMENT_METHODS.map((method) => ({
              value: method,
              label: payment.method[method],
            }))}
            // The dialog is 27rem inside: three across, one column on a phone.
            columns={{ base: 1, wider: [{ from: '26rem', columns: 3 }] }}
            onChange={(paymentMethods) =>
              setDraft({
                ...value,
                paymentMethods: paymentMethods as TaskPaymentMethod[],
              })
            }
            errorText={error(problems.paymentMethods)}
          />
          <FormField label={inv.noteLabel} errorText={error(problems.note)}>
            <Textarea
              rows={3}
              maxLength={INVOICE_NOTE_MAX}
              placeholder={inv.notePlaceholder}
              value={value.note}
              onChange={(event) =>
                setDraft({ ...value, note: event.target.value })
              }
            />
          </FormField>
          {/* What an invoice is here, as the form's last, quiet line. */}
          <Text {...formControlHelperTextProps}>
            {formatMessage(inv.note, {
              name: me?.profile?.name?.trim() || t.fallbackWorker,
            })}
          </Text>
        </FormStack>
      )}
    </Modal>
  )
}

/**
 * The worker marks their invoice paid: the booking is completed, for good.
 * It asks first, naming who paid and how much.
 */
export function MarkInvoicePaidDialog({ open, onOpenChange }: DialogProps) {
  const { myOrder, runOrderAction, orderActionPending } = useTaskDetail()
  const inv = useI11n(bag).invoice
  const name = useCounterpartName()
  const failure = useDialogError(open)
  if (!myOrder?.invoice) return null

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={inv.paidTitle}
      description={formatMessage(inv.paidBody, {
        name,
        amount: formatOrderInvoiceTotal(myOrder),
      })}
      size="sm"
      cancelLabel={inv.keep}
      submitLabel={inv.markPaid}
      submitLoading={orderActionPending === 'markInvoicePaid'}
      error={failure.error}
      onSubmit={() => {
        void failure
          .run(() => runOrderAction({ type: 'markInvoicePaid' }))
          .then((ok) => {
            if (ok) onOpenChange(false)
          })
      }}
    />
  )
}

/**
 * The customer disputes the invoice, with a reason the worker reads. Slashie
 * does not step in: the worker can send a corrected invoice, and the customer
 * can report them at any time.
 */
export function DisputeInvoiceDialog({ open, onOpenChange }: DialogProps) {
  const { myOrder, runOrderAction, orderActionPending } = useTaskDetail()
  const inv = useI11n(bag).invoice
  const name = useCounterpartName()
  const [reason, setReason] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const failure = useDialogError(open)
  if (!myOrder?.invoice) return null
  const problem = disputeReasonProblem(reason)
  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) {
      setReason('')
      setShowErrors(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={close}
      title={inv.disputeTitle}
      description={formatMessage(inv.disputeBody, { name })}
      size="md"
      sheetOnPhones
      cancelLabel={inv.keep}
      submitLabel={inv.dispute}
      submitVariant="danger"
      submitLoading={orderActionPending === 'disputeInvoice'}
      error={failure.error}
      onSubmit={(form) => {
        if (problem) {
          failure.clear()
          setShowErrors(true)
          focusFirstInvalid(form)
          return
        }
        void failure
          .run(() =>
            runOrderAction({ type: 'disputeInvoice', reason: reason.trim() }),
          )
          .then((ok) => {
            if (ok) close(false)
          })
      }}
    >
      <FormStack>
        <FormField
          label={inv.disputeReasonLabel}
          errorText={showErrors && problem ? inv.errors[problem] : undefined}
          required
        >
          <Textarea
            rows={3}
            maxLength={INVOICE_REASON_MAX}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
      </FormStack>
    </Modal>
  )
}

/**
 * The invoice dialogs, mounted once by the task's provider and opened from
 * anywhere under it (`openInvoiceDialog`): the main button, the invoice in
 * the summary, the booking sheet in Messages. Living here, above everything
 * that redraws when the task's data refreshes, a dialog stays open until the
 * person answers it.
 */
export function InvoiceDialogHost() {
  const { invoiceDialog, openInvoiceDialog, closeInvoiceDialog, myOrder } =
    useTaskDetail()
  if (!myOrder) return null
  const toggle = (kind: InvoiceActionKind) => (open: boolean) =>
    open ? openInvoiceDialog(kind) : closeInvoiceDialog(kind)
  return (
    <>
      <SendInvoiceDialog
        open={invoiceDialog === 'send'}
        onOpenChange={toggle('send')}
      />
      <MarkInvoicePaidDialog
        open={invoiceDialog === 'paid'}
        onOpenChange={toggle('paid')}
      />
      <DisputeInvoiceDialog
        open={invoiceDialog === 'dispute'}
        onOpenChange={toggle('dispute')}
      />
    </>
  )
}
