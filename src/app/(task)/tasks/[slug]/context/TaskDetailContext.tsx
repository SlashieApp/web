'use client'

import type { MeQuery, TaskPaymentMethod } from '@codegen/schema'
import { createContext, useContext } from 'react'

import type { C2CReview } from '@/content/reviews/reviewModel'
import type { OrderCloseView, OrderItem } from '@/utils/orderHelpers'
import type { TimeSlotDraft } from '@/utils/timeSlots'

import type { TaskCardTask } from '@/app/(task)/components/ui/TaskCard'
import type { TaskLocationAccess } from '@/app/(task)/helpers/taskLocationAccess'
import type { DisplacedMainAction } from '@/app/(task)/tasks/[slug]/find-worker/helpers/findWorker'
import type { TaskDetailPermissions } from '../helpers/getTaskDetailPermissions'
import type { InvoiceActionKind } from '../helpers/invoiceActions'
import type { TaskDetailMainCtaModel } from '../helpers/taskDetailMainCtaModel'
import type { TaskDetailTab } from '../helpers/taskDetailTabs'
import type { TaskDetailRecord } from '../helpers/taskDetailUtils'
import type { TaskDetailViewName } from '../views'

export type TaskDetailData = {
  taskId: string
  task: TaskDetailRecord | null
  /** Card view model from the listing click; read once on mount, never merged. */
  seed: TaskCardTask | null
  /**
   * Shared loading signal for every section. True until the public entity
   * has settled (loaded, empty, or error). Seeded named slots still render
   * real content while this is true.
   */
  pending: boolean
  error: Error | null
  refetch: () => void
  myOrder: OrderItem | null
  /** Done/Failed state of `myOrder`, re-evaluated at the booked start. */
  orderClose: OrderCloseView | null
  orderLoading: boolean
  /** Client Task.gql data (viewer fields + quotes) is loading. */
  viewerLoading: boolean
  /**
   * True once the viewer's state is CONFIRMED (viewer + quotes + me resolved).
   * Status-dependent UI should render loading placeholders until then.
   */
  statusReady: boolean
  /**
   * The viewer's part of the task, or their account, was asked for and did not
   * come (FE-746). Nobody knows who is looking, so a page says it couldn't load
   * and offers `refetch`, never a stranger's view of the task. A refresh that
   * fails leaves this false: what is on screen stays.
   */
  viewerLoadFailed: boolean
  /**
   * What this viewer may see of the task's location (`taskLocationAccess`):
   * the one answer the map, the location row, the chip, the maps link and the
   * poster note all read.
   */
  locationAccess: TaskLocationAccess
  /** The quotes list is part of Task.gql; true during its first client load. */
  quotesLoading: boolean
  me: MeQuery['me'] | null
  meLoading: boolean
  isAuthenticated: boolean
  myQuote: TaskDetailRecord['quotes'][number] | null
  sortedQuotes: TaskDetailRecord['quotes']
  lowestPricePence: number | null
  workerBillingLoading: boolean
  hasPro: boolean
  quotesRemainingThisMonth: number | null
  quoteLimitReached: boolean
}

export type TaskDetailQuoteForm = {
  quoteAmountInput: string
  quoteMessageInput: string
  /** 1–2 proposed times (local wall time) sent with the quote. */
  quoteSlots: TimeSlotDraft[]
  setQuoteAmountInput: (v: string) => void
  setQuoteMessageInput: (v: string) => void
  setQuoteSlots: (v: TimeSlotDraft[]) => void
  quoteError: string | null
  /** The quote was refused because worker checks are missing (FE-643). */
  quoteNeedsChecks?: boolean
  quoteSuccess: string | null
}

/** Mutations on the viewer's order (mutual close and booking requests). */
export type OrderAction =
  /** The worker's invoice (BE-155): send or replace it. */
  | {
      type: 'sendInvoice'
      amount: number
      note: string
      paymentMethods: TaskPaymentMethod[]
    }
  /** The worker marks it paid: the booking is completed. Final. */
  | { type: 'markInvoicePaid' }
  /** The customer disputes it, with a reason. */
  | { type: 'disputeInvoice'; reason: string }
  /** The worker has set off (BE-180); null for "longer, or not sure". */
  | { type: 'markOnTheWay'; minutes: number | null }
  | { type: 'requestReschedule'; slots: TimeSlotDraft[] }
  | { type: 'confirmReschedule'; slotId: string }
  | { type: 'declineReschedule' }
  | { type: 'cancelRescheduleRequest' }
  | { type: 'requestCancellation' }
  /** End the booking on your own (BE-125): until 24 hours before the start. */
  | { type: 'cancelOrder' }
  | { type: 'acceptCancellation' }
  | { type: 'declineCancellation' }
  | { type: 'withdrawCancellation' }

export type TaskDetailActions = {
  acceptError: string | null
  cancelError: string | null
  /** Last failed order action, shown in the booking panel. */
  jobActionError: string | null
  acceptingQuoteId: string | null
  quoting: boolean
  cancelingTask: boolean
  /** The order action in flight, if any. */
  orderActionPending: OrderAction['type'] | null
  onSubmitQuote: () => Promise<boolean>
  onAcceptQuote: (quoteId: string, selectedSlotId: string) => Promise<void>
  /** Resolves true when the order action succeeded. */
  runOrderAction: (action: OrderAction) => Promise<boolean>
  /**
   * The invoice dialog that is open, if any (FE-641): the form to send or
   * change it, the worker's Mark as paid confirm, or the customer's dispute.
   * Held here, once per task, so the main button, the invoice in the summary
   * and the Messages thread all open the same dialog, and a data refresh that
   * redraws any of them cannot close it.
   */
  invoiceDialog: InvoiceActionKind | null
  openInvoiceDialog: (dialog: InvoiceActionKind) => void
  /**
   * Closes `dialog` if it is the one open. A dialog that closes late (after
   * its send went through, or once its exit has played) must not close the
   * next one the person has already opened.
   */
  closeInvoiceDialog: (dialog: InvoiceActionKind) => void
  /**
   * "How far away are you?" is open (FE-718). Held here for the same reason:
   * the main button, Help & actions and the Messages booking drawer open it.
   */
  onTheWayOpen: boolean
  setOnTheWayOpen: (open: boolean) => void
  /**
   * Cancel the task (`permissions.canCancelTask`), once the owner confirmed in
   * `CancelTaskDialog`. Resolves true once cancelled.
   */
  onCancelTask: () => Promise<boolean>
  /**
   * Reopen the task for quotes (`permissions.canReopen`, BE-108), once the
   * owner confirmed. Resolves true once reopened.
   */
  onReopenTask: () => Promise<boolean>
  reopeningTask: boolean
  /**
   * Withdraw the viewer's pending quote (`permissions.canWithdrawQuote`), once
   * they confirmed in `WithdrawQuoteDialog`. Resolves true once withdrawn.
   */
  onWithdrawQuote: () => Promise<boolean>
  withdrawingQuote: boolean
  scrollToQuoteForm: () => void
  setActiveTab: (
    tab: TaskDetailTab,
    options?: { hash?: string; scrollId?: string },
  ) => void
}

export type TaskDetailContextValue = TaskDetailData &
  TaskDetailQuoteForm &
  TaskDetailActions & {
    permissions: TaskDetailPermissions
    /** What this viewer sees right now (see `views/README.md`). */
    view: TaskDetailViewName
    activeTab: TaskDetailTab
    /** The view's primary action. Null when it has none. */
    mainCta: TaskDetailMainCtaModel | null
    /** What gave the main button up, for the options menu, in order (FE-682). */
    menuActions: readonly DisplacedMainAction[]
    /** The task's Messages thread, or the inbox until it is known (FE-271). */
    taskThreadHref: string
    viewerHasSubmittedReview: boolean
    orderReview: {
      canSubmit: boolean
      viewerReview: C2CReview | null
      counterpartyReview: C2CReview | null
      /** It could not be loaded, and there is nothing earlier to show. */
      failed: boolean
      loading: boolean
      refetch: () => Promise<void>
    }
  }

const TaskDetailContext = createContext<TaskDetailContextValue | null>(null)

export { TaskDetailContext }

export function useTaskDetail() {
  const context = useContext(TaskDetailContext)
  if (!context) {
    throw new Error('useTaskDetail must be used within TaskDetailProvider')
  }
  return context
}

export const useTask = useTaskDetail

export function usePending() {
  return useTaskDetail().pending
}

export function useSeed() {
  return useTaskDetail().seed
}
