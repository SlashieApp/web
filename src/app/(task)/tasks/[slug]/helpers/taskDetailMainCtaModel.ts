import { OrderStatus } from '@codegen/schema'

import { workerSetupHref } from '@/app/(stepflow)/worker/setup/helpers/workerSetupHref'
import { formatMessage } from '@/i18n/loadPageI11n'
import {
  type OrderItem,
  formatOrderAgreedPrice,
  formatOrderInvoiceTotal,
} from '@/utils/orderHelpers'
import { formatPrice } from '@/utils/price'
import { repostTaskHref } from '@/utils/taskHandoff'

import {
  type TaskBudgetCopy,
  taskBudgetUnitLabel,
} from '@/app/(task)/helpers/taskBudget/taskBudget'
import {
  type TaskPaymentCopy,
  paymentMethodsLine,
} from '@/app/(task)/helpers/taskPayment/taskPayment'
import type bag from '../i11n.json'
import { type TaskDetailPrimaryAction, liveQuoteCount } from '../views'

import { orderCounterpart, taskBudgetDisplayLine } from './taskDetailUtils'
import type { TaskDetailRecord } from './taskDetailUtils'

type TaskDetailCopy = (typeof bag)['en']

export type TaskDetailMainCtaContent = {
  eyebrow: string
  value: string
  meta?: string
  /** One muted line by the button: "{customer} asked you to quote" (FE-507). */
  note?: string
}

/** `button`: the action alone. `quoted`: text joined to the action. */
export type TaskDetailMainCtaModel = {
  action: TaskDetailPrimaryAction
  presentation: 'button' | 'quoted'
  buttonLabel: string
  /**
   * Where it goes. None for Compare quotes, which goes to the quotes on this
   * page, for Reopen task, which asks first in a dialog, and for the booked
   * worker's own actions (`dialog`).
   */
  href?: string
  /**
   * The dialog the button opens: the form to send or change the invoice, the
   * confirm before it is marked paid (FE-641), or "How far away are you?"
   * (FE-718).
   */
  dialog?: 'sendInvoice' | 'markPaid' | 'onTheWay'
  /** Download the receipt in place (completed job, once reviewed). */
  receipt?: boolean
  content?: TaskDetailMainCtaContent
}

function budgetContent(
  task: TaskDetailRecord,
  copy: TaskDetailCopy,
  budgetCopy: TaskBudgetCopy,
  paymentCopy: TaskPaymentCopy,
): TaskDetailMainCtaContent {
  return {
    eyebrow: copy.details.budget,
    value: taskBudgetDisplayLine(task, 'visitor', budgetCopy.open),
    meta:
      [
        taskBudgetUnitLabel(task.budget, budgetCopy),
        // Every method the poster accepts (FE-599).
        paymentMethodsLine(task, paymentCopy),
      ]
        .filter(Boolean)
        .join(' · ') || undefined,
  }
}

/** Contact details on the booked CTA: phone and/or email. */
function contactLine(
  ...parts: (string | null | undefined)[]
): string | undefined {
  return parts.filter(Boolean).join(' · ') || undefined
}

/** The page's main button for the view's primary action. */
export function buildTaskDetailMainCta(input: {
  action: TaskDetailPrimaryAction | null
  task: TaskDetailRecord
  order: OrderItem | null
  myQuote: TaskDetailRecord['quotes'][number] | null
  isOwner: boolean
  viewerHasSubmittedReview: boolean
  /**
   * The customer who asked this worker to quote and hasn't been told Not for
   * me (FE-507); null for anyone else. Only Send quote carries the note.
   */
  invitedBy?: string | null
  /** The task's Messages thread, or the inbox when it is not known yet. */
  messageHref: string
  copy: TaskDetailCopy
  /** Budget words in the reader's language (FE-584). */
  budgetCopy: TaskBudgetCopy
  /** Payment method words in the reader's language (FE-599). */
  paymentCopy: TaskPaymentCopy
  /** `Intl` locale for the Done card's date (`en-GB`, `zh-HK`). */
  dateLocale: string
}): TaskDetailMainCtaModel | null {
  const { action, task, order, myQuote, isOwner, copy } = input
  if (!action) return null
  const taskPath = `/tasks/${task.id}`
  const button = (
    buttonLabel: string,
    href: string,
  ): TaskDetailMainCtaModel => ({
    action,
    presentation: 'button',
    buttonLabel,
    href,
  })
  const quoted = (
    buttonLabel: string,
    content: TaskDetailMainCtaContent,
    href?: string,
  ): TaskDetailMainCtaModel => ({
    action,
    presentation: 'quoted',
    buttonLabel,
    content,
    href,
    receipt: href ? undefined : true,
  })
  const party = order ? orderCounterpart(task, order, isOwner, copy) : null

  switch (action) {
    case 'preview':
      return button(copy.cta.preview, `${taskPath}/preview`)
    case 'findWorker':
      return button(copy.cta.findWorker, `${taskPath}/find-worker`)
    // Live quotes only, the number the quotes' own heading gives.
    case 'compareQuotes': {
      const count = liveQuoteCount(task.quotes)
      return {
        action,
        presentation: 'button',
        buttonLabel:
          count === 1
            ? copy.cta.viewQuote
            : formatMessage(copy.cta.compareQuotes, { count }),
      }
    }
    case 'signInToQuote':
      return button(
        copy.cta.signInToQuote,
        `/login?next=${encodeURIComponent(`${taskPath}/quote`)}`,
      )
    case 'repost':
      return button(copy.actions.repostTask, repostTaskHref(task.id))
    case 'reopen':
      return { action, presentation: 'button', buttonLabel: copy.reopen.action }
    case 'browseTasks':
      return button(copy.cta.browseTasks, '/search')
    case 'sendQuote':
      return quoted(
        copy.cta.sendQuote,
        {
          ...budgetContent(task, copy, input.budgetCopy, input.paymentCopy),
          // A blank name reads as the customer fallback, as the Messages pin does.
          note:
            input.invitedBy == null
              ? undefined
              : formatMessage(copy.cta.invitedBy, {
                  customer: input.invitedBy.trim() || copy.fallbackCustomer,
                }),
        },
        `${taskPath}/quote`,
      )
    case 'becomeWorker': {
      const budget = budgetContent(
        task,
        copy,
        input.budgetCopy,
        input.paymentCopy,
      )
      return quoted(
        copy.cta.becomeWorker,
        task.budget ? { ...budget, eyebrow: copy.cta.youCanEarn } : budget,
        workerSetupHref(taskPath),
      )
    }
    case 'editQuote':
      return quoted(
        copy.cta.editQuote,
        myQuote?.price
          ? {
              eyebrow: copy.cta.quoteSent,
              value: formatPrice(myQuote.price),
              meta: copy.cta.askingPrice,
            }
          : {
              eyebrow: copy.cta.yourQuote,
              value: copy.cta.quoteSentValue,
              meta: copy.cta.awaitingReview,
            },
        `${taskPath}/quote`,
      )
    // FE-718: the worker sets off. What the job pays and who it is for, as
    // Send invoice has from the start.
    case 'onMyWay':
      if (!order) return null
      return {
        action,
        presentation: 'quoted',
        buttonLabel: copy.onTheWay.action,
        dialog: 'onTheWay',
        content: {
          eyebrow: copy.invoice.ctaEyebrow,
          value: formatOrderAgreedPrice(order),
          meta: party?.name,
        },
      }
    // FE-641: the worker's invoice. The total is the agreed price until they
    // send one; a disputed invoice asks for a corrected one.
    case 'sendInvoice': {
      if (!order) return null
      const disputed = Boolean(order.invoice?.dispute)
      return {
        action,
        presentation: 'quoted',
        buttonLabel: disputed ? copy.invoice.sendCorrected : copy.invoice.send,
        dialog: 'sendInvoice',
        content: disputed
          ? {
              eyebrow: copy.invoice.ctaDisputedEyebrow,
              value: formatOrderInvoiceTotal(order),
              meta: party?.name,
            }
          : {
              eyebrow: copy.invoice.ctaEyebrow,
              value: formatOrderAgreedPrice(order),
              meta: party?.name,
            },
      }
    }
    case 'markPaid':
      if (!order?.invoice) return null
      return {
        action,
        presentation: 'quoted',
        buttonLabel: copy.invoice.markPaid,
        dialog: 'markPaid',
        content: {
          eyebrow: copy.invoice.ctaSentEyebrow,
          value: formatOrderInvoiceTotal(order),
          meta: party?.name,
        },
      }
    // FE-271: the other party's contact details; the button opens Messages.
    case 'message':
      return quoted(
        copy.cta.message,
        {
          eyebrow: isOwner ? copy.booking.yourWorker : copy.cta.yourCustomer,
          value: party?.name ?? '',
          meta: contactLine(party?.phone, party?.email),
        },
        input.messageHref,
      )
    // Review until this viewer submits, then the receipt (it doesn't wait
    // for the other party).
    case 'review': {
      if (!order) return null
      // Reviews also open on a dispute, on a booking that is not completed.
      const completed = order.status === OrderStatus.Completed
      const content = {
        eyebrow: completed
          ? copy.cta.completed
          : copy.invoice.ctaDisputedEyebrow,
        value:
          isOwner && party
            ? party.name
            : completed
              ? formatOrderAgreedPrice(order)
              : formatOrderInvoiceTotal(order) || formatOrderAgreedPrice(order),
      }
      if (!input.viewerHasSubmittedReview) {
        return quoted(
          copy.cta.review,
          content,
          `${taskPath}/review?orderId=${encodeURIComponent(order.id)}`,
        )
      }
      // The receipt is for a completed job. After reviewing a disputed,
      // unpaid invoice the way on is Messages.
      return completed
        ? quoted(copy.cta.getReceipt, content)
        : quoted(
            copy.cta.message,
            {
              eyebrow: isOwner
                ? copy.booking.yourWorker
                : copy.cta.yourCustomer,
              value: party?.name ?? '',
              meta: contactLine(party?.phone, party?.email),
            },
            input.messageHref,
          )
    }
  }
}
