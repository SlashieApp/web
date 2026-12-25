'use client'

import { taskBudgetBag } from '@/app/(task)/helpers/taskBudget/taskBudget'
import { taskPaymentBag } from '@/app/(task)/helpers/taskPayment/taskPayment'
import { invitedProperty } from '@/content/quoteInvitations/invitedProperty'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import type { DocumentNode } from '@apollo/client'
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import type {
  AcceptQuoteMutation,
  AddQuoteMutation,
  CancelTaskMutation,
  MeQuery,
  ReopenTaskMutation,
  TaskCoreQuery,
  TaskQuery,
  WithdrawQuoteMutation,
} from '@codegen/schema'
import { Currency, OrderStatus, TaskBookingStatus } from '@codegen/schema'
import { usePathname, useRouter } from 'next/navigation'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import bag from '../i11n.json'

import { isEmailVerified } from '@/app/(auth)/helpers/emailVerification'
import { useMe, useUserStore } from '@/app/(auth)/store/user'
import {
  hasUnlimitedQuoting,
  isQuoteLimitReached,
} from '@/app/(dashboard)/helpers/workerMembershipHelpers'
import { isWorkerSetupComplete } from '@/app/(stepflow)/worker/setup/helpers/workerSetupEligibility'
import { workerSetupHref } from '@/app/(stepflow)/worker/setup/helpers/workerSetupHref'
import {
  markTaskMoment,
  postedMomentStorage,
} from '@/app/(task)/helpers/postedMoment/postedMoment'
import {
  displacedMainActions,
  withFindWorker,
} from '@/app/(task)/tasks/[slug]/find-worker/helpers/findWorker'
import AcceptOrderCancellation from '@/app/(task)/tasks/[slug]/graphql/AcceptOrderCancellation.gql'
import AcceptQuote from '@/app/(task)/tasks/[slug]/graphql/AcceptQuote.gql'
import AddQuote from '@/app/(task)/tasks/[slug]/graphql/AddQuote.gql'
import CancelOrder from '@/app/(task)/tasks/[slug]/graphql/CancelOrder.gql'
import CancelRescheduleRequest from '@/app/(task)/tasks/[slug]/graphql/CancelRescheduleRequest.gql'
import CancelTask from '@/app/(task)/tasks/[slug]/graphql/CancelTask.gql'
import ConfirmReschedule from '@/app/(task)/tasks/[slug]/graphql/ConfirmReschedule.gql'
import DeclineOrderCancellation from '@/app/(task)/tasks/[slug]/graphql/DeclineOrderCancellation.gql'
import DeclineReschedule from '@/app/(task)/tasks/[slug]/graphql/DeclineReschedule.gql'
import DisputeOrderInvoice from '@/app/(task)/tasks/[slug]/graphql/DisputeOrderInvoice.gql'
import MarkOrderInvoicePaid from '@/app/(task)/tasks/[slug]/graphql/MarkOrderInvoicePaid.gql'
import MarkOrderOnTheWay from '@/app/(task)/tasks/[slug]/graphql/MarkOrderOnTheWay.gql'
import ReopenTask from '@/app/(task)/tasks/[slug]/graphql/ReopenTask.gql'
import RequestOrderCancellation from '@/app/(task)/tasks/[slug]/graphql/RequestOrderCancellation.gql'
import RequestReschedule from '@/app/(task)/tasks/[slug]/graphql/RequestReschedule.gql'
import SendOrderInvoice from '@/app/(task)/tasks/[slug]/graphql/SendOrderInvoice.gql'
import Task from '@/app/(task)/tasks/[slug]/graphql/Task.gql'
import TaskCore from '@/app/(task)/tasks/[slug]/graphql/TaskCore.gql'
import WithdrawOrderCancellation from '@/app/(task)/tasks/[slug]/graphql/WithdrawOrderCancellation.gql'
import WithdrawQuote from '@/app/(task)/tasks/[slug]/graphql/WithdrawQuote.gql'
import { getTaskDetailPermissions } from '@/app/(task)/tasks/[slug]/helpers/getTaskDetailPermissions'
import { taskTimelineAsGuest } from '@/app/(task)/tasks/[slug]/helpers/taskActivityLog'
import { buildTaskDetailMainCta } from '@/app/(task)/tasks/[slug]/helpers/taskDetailMainCtaModel'
import {
  TASK_DETAIL_TAB,
  type TaskDetailTab,
  readTaskDetailHash,
  resolveTaskDetailTab,
  writeTaskDetailHash,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailTabs'
import {
  type TaskClientRecord,
  type TaskDetailRecord,
  orderCounterpart,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailUtils'
import { taskQueryVariables } from '@/app/(task)/tasks/[slug]/helpers/taskQueryVariables'
import {
  availablePrimaryAction,
  taskReopenFrom,
} from '@/app/(task)/tasks/[slug]/helpers/taskSuspension'
import {
  TASK_DETAIL_VIEWS,
  getTaskDetailView,
} from '@/app/(task)/tasks/[slug]/views'
import { accountHasPro } from '@/content/pro/accountPro'
import Me from '@/graphql/Me.gql'
import { errorSayer } from '@/ui/Modal/useDialogError'
import {
  EVENTS,
  capture,
  trackFlowFailed,
  trackFlowSucceeded,
} from '@/utils/analytics'
import { whenApiAnswers } from '@/utils/apolloClient'
import { showAppToast } from '@/utils/appToast'
import { getAuthToken } from '@/utils/auth'
import {
  getGraphQLErrorCode,
  isAccountDisabledError,
  isConnectionError,
  isWorkerQuoteLimitError,
} from '@/utils/graphqlErrors'
import { isGraphqlTaskNotFound } from '@/utils/graphqlResponse'
import {
  type OrderItem,
  currentTaskOrder,
  isOrderClosed,
  orderCloseView,
} from '@/utils/orderHelpers'
import { priceToPence } from '@/utils/price'
import {
  type TimeSlotDraft,
  timeSlotInputsFromDrafts,
  validateTimeSlotDrafts,
} from '@/utils/timeSlots'
import { useApiErrorMessage } from '@/utils/useApiErrorMessage'
import { InvoiceDialogHost } from '../components/invoice/InvoiceDialogs'
import { OnTheWayDialog } from '../components/overview/OnTheWayDialog'
import type { InvoiceActionKind } from '../helpers/invoiceActions'
import { canReviewOrder } from '../helpers/reviewEligibility'
import { useOrderReviewState } from '../helpers/useOrderReviewState'

import { useMessagesOptional } from '@/app/(messages)/messages/context/MessagesProvider'
import { taskHandoffFor } from '@/app/(task)/helpers/taskCardHandoff'
import {
  taskLocationAccess,
  workerOrderStatus,
} from '@/app/(task)/helpers/taskLocationAccess'
import { MESSAGES_HREF } from '@ui'
import { TaskDetailViewCapture } from '../components/analytics/TaskDetailViewCapture'
import { type OrderAction, TaskDetailContext } from './TaskDetailContext'

const ORDER_POLL_MS = 30_000

/**
 * Codes that mean the task or booking changed under the viewer (BE-108 adds
 * the suspensions): read it again so the page shows where it stands. The last
 * three are "I’m on my way" (FE-718) said on another device, said for a time
 * that has been moved, or said once the invoice is out.
 */
const STALE_TASK_CODES = new Set([
  'ORDER_CHANGED',
  'ORDER_NOT_ACTIVE',
  'TASK_CHANGED',
  'TASK_SUSPENDED',
  'COUNTERPARTY_SUSPENDED',
  'ON_THE_WAY_ALREADY_SENT',
  'ON_THE_WAY_TOO_EARLY',
  'ON_THE_WAY_TOO_LATE',
])

/** The API says there is no such task, which is not a failed request. */
function saysTaskNotFound(error: unknown): boolean {
  return isGraphqlTaskNotFound(
    (error as { graphQLErrors?: unknown } | undefined)?.graphQLErrors ?? error,
  )
}

function isStaleTaskError(error: unknown): boolean {
  return STALE_TASK_CODES.has(getGraphQLErrorCode(error) ?? '')
}

/** setTimeout's ceiling (~24.8 days); longer waits re-arm on the next render. */
const MAX_TIMER_MS = 2_147_000_000

type OrderActionSpec = {
  document: DocumentNode
  variables: Record<string, unknown>
  /** Mutation root field returning the updated Order. */
  field: string
  flow:
    | 'order_invoice'
    | 'order_on_the_way'
    | 'order_reschedule'
    | 'order_cancel'
}

function orderActionSpec(
  action: OrderAction,
  orderId: string,
): OrderActionSpec {
  switch (action.type) {
    case 'sendInvoice':
      return {
        document: SendOrderInvoice,
        variables: {
          orderId,
          input: {
            amount: action.amount,
            note: action.note,
            paymentMethods: action.paymentMethods,
          },
        },
        field: 'sendOrderInvoice',
        flow: 'order_invoice',
      }
    case 'markInvoicePaid':
      return {
        document: MarkOrderInvoicePaid,
        variables: { orderId },
        field: 'markOrderInvoicePaid',
        flow: 'order_invoice',
      }
    case 'disputeInvoice':
      return {
        document: DisputeOrderInvoice,
        variables: { orderId, reason: action.reason },
        field: 'disputeOrderInvoice',
        flow: 'order_invoice',
      }
    case 'markOnTheWay':
      return {
        document: MarkOrderOnTheWay,
        variables: { orderId, minutes: action.minutes },
        field: 'markOrderOnTheWay',
        flow: 'order_on_the_way',
      }
    case 'requestReschedule':
      return {
        document: RequestReschedule,
        variables: {
          orderId,
          proposedSlots: timeSlotInputsFromDrafts(action.slots),
        },
        field: 'requestReschedule',
        flow: 'order_reschedule',
      }
    case 'confirmReschedule':
      return {
        document: ConfirmReschedule,
        variables: { orderId, slotId: action.slotId },
        field: 'confirmReschedule',
        flow: 'order_reschedule',
      }
    case 'declineReschedule':
      return {
        document: DeclineReschedule,
        variables: { orderId },
        field: 'declineReschedule',
        flow: 'order_reschedule',
      }
    case 'cancelRescheduleRequest':
      return {
        document: CancelRescheduleRequest,
        variables: { orderId },
        field: 'cancelRescheduleRequest',
        flow: 'order_reschedule',
      }
    case 'requestCancellation':
      return {
        document: RequestOrderCancellation,
        variables: { orderId },
        field: 'requestOrderCancellation',
        flow: 'order_cancel',
      }
    case 'cancelOrder':
      return {
        document: CancelOrder,
        variables: { orderId },
        field: 'cancelOrder',
        flow: 'order_cancel',
      }
    case 'acceptCancellation':
      return {
        document: AcceptOrderCancellation,
        variables: { orderId },
        field: 'acceptOrderCancellation',
        flow: 'order_cancel',
      }
    case 'declineCancellation':
      return {
        document: DeclineOrderCancellation,
        variables: { orderId },
        field: 'declineOrderCancellation',
        flow: 'order_cancel',
      }
    case 'withdrawCancellation':
      return {
        document: WithdrawOrderCancellation,
        variables: { orderId },
        field: 'withdrawOrderCancellation',
        flow: 'order_cancel',
      }
  }
}

/** The toast once an order action went through (the app's `successToast`). */
function orderActionToast(
  action: OrderAction['type'],
  status: OrderStatus,
  copy: Pick<(typeof bag)['en'], 'close' | 'invoice' | 'onTheWay' | 'requests'>,
  /** The other person on the booking. */
  name: string,
): string {
  if (action === 'sendInvoice') return copy.invoice.sentToast
  if (action === 'markInvoicePaid') return copy.invoice.paidToast
  if (action === 'disputeInvoice') return copy.invoice.disputedToast
  if (action === 'markOnTheWay') {
    return formatMessage(copy.onTheWay.toast, { name })
  }
  if (status === OrderStatus.Cancelled) return copy.close.cancelledToast
  if (action === 'requestReschedule' || action === 'requestCancellation') {
    return copy.requests.requestSentToast
  }
  return copy.requests.updatedToast
}

const clientSnapshot = () => true
const serverSnapshot = () => false
const subscribeNoop = () => () => {}
/** Stable empty-quotes ref so the merged task memo doesn't churn before client data loads. */
const EMPTY_QUOTES: NonNullable<TaskQuery['task']>['quotes'] = []

type TaskDetailProviderProps = {
  taskId: string
  /**
   * Public task meta from an SSR TaskCore query (quote flow, stories).
   * The listing→detail navigation omits this so the page can paint from
   * `seed` while the client fetch is in flight.
   */
  initialTask?: TaskCoreQuery['task'] | null
  /**
   * `guest` renders the page as a signed-out visitor (owner preview): no
   * viewer, guest permissions, and only the public task fields.
   */
  viewAs?: 'guest'
  /** False outside the task page (e.g. a Messages thread): no task-view analytics. */
  captureView?: boolean
  /**
   * This surface has no status block to play a success moment (the
   * conversation), so a success keeps its pop-up. Off on the task's page,
   * where the block is the confirmation (motion group C).
   */
  confirmWithToast?: boolean
  children: React.ReactNode
}

export function TaskDetailProvider({
  taskId,
  initialTask,
  viewAs,
  captureView = true,
  confirmWithToast = false,
  children,
}: TaskDetailProviderProps) {
  const asGuest = viewAs === 'guest'
  const router = useRouter()
  const pathname = usePathname()
  const t = useI11n(bag)
  const budgetCopy = useI11n(taskBudgetBag)
  const paymentCopy = useI11n(taskPaymentBag)
  /** `Intl` locale for dates (as `useDateLocale` in TaskFacts). */
  const dateLocale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  // A failed request in the reader's language; this bag's own lines come first.
  const serverError = useApiErrorMessage(t.serverErrors)
  const [seed] = useState(() => taskHandoffFor(taskId))
  const [quoteAmountInput, setQuoteAmountInput] = useState('')
  const [quoteMessageInput, setQuoteMessageInput] = useState('')
  const [quoteSlots, setQuoteSlots] = useState<TimeSlotDraft[]>([])
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [quoteNeedsChecks, setQuoteNeedsChecks] = useState(false)
  const [quoteSuccess, setQuoteSuccess] = useState<string | null>(null)
  const [acceptError, setAcceptError] = useState<string | null>(null)
  const [acceptingQuoteId, setAcceptingQuoteId] = useState<string | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [jobActionError, setJobActionError] = useState<string | null>(null)
  const [orderActionPending, setOrderActionPending] = useState<
    OrderAction['type'] | null
  >(null)
  // The invoice dialog that is open (FE-641), held once for the task.
  const [invoiceDialog, setInvoiceDialog] = useState<InvoiceActionKind | null>(
    null,
  )
  const openInvoiceDialog = useCallback(
    (dialog: InvoiceActionKind) => setInvoiceDialog(dialog),
    [],
  )
  const closeInvoiceDialog = useCallback(
    (dialog: InvoiceActionKind) =>
      setInvoiceDialog((open) => (open === dialog ? null : open)),
    [],
  )
  // "How far away are you?" (FE-718), held once for the task too.
  // One booking action at a time. The buttons go quiet only at the next
  // draw, so a second tap in the same moment is stopped here.
  const orderActionBusyRef = useRef(false)
  const [onTheWayOpen, setOnTheWayOpen] = useState(false)
  const [explicitTab, setExplicitTab] = useState<TaskDetailTab | null>(() => {
    const hash = readTaskDetailHash()
    return hash ? resolveTaskDetailTab(hash, TASK_DETAIL_TAB.overview) : null
  })
  const isAuthenticated = !asGuest && Boolean(getAuthToken())
  const zustandMe = useMe()
  const getUser = useUserStore((s) => s.getUser)
  const meHydratedRef = useRef(false)

  const {
    data: meData,
    loading: meLoading,
    error: meError,
    refetch: refetchMe,
  } = useQuery<MeQuery>(Me, {
    skip: !isAuthenticated,
    fetchPolicy: 'cache-and-network',
  })
  const me = asGuest ? null : (zustandMe ?? meData?.me ?? null)
  const meLoadingResolved = Boolean(isAuthenticated && meLoading && !me)
  const hasWorkerRow = Boolean(me?.worker?.id)
  const hasWorkerProfile = isWorkerSetupComplete(me)
  // Slashie Pro is the account's (BE-145); quoting reads it for workers only.
  const workerMembership = me?.worker ? (me.membership ?? null) : null
  const hasPro = hasUnlimitedQuoting(workerMembership)
  // The account's own Slashie Pro, worker or not: what the poster's perks
  // read (Find worker, FE-603). Never the worker-only read above.
  const accountPro = accountHasPro(me)
  const quotesRemainingThisMonth =
    workerMembership?.quotesRemainingThisMonth ?? null
  const quoteLimitReached = isQuoteLimitReached(workerMembership)
  const workerBillingLoading = Boolean(
    isAuthenticated && hasWorkerRow && meLoadingResolved,
  )

  const onMembershipRefreshMount = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || meHydratedRef.current || !isAuthenticated) return
      meHydratedRef.current = true
      void getUser()
    },
    [getUser, isAuthenticated],
  )

  const ssrSeeded = initialTask !== undefined
  const skipCore = ssrSeeded
  const {
    data: coreData,
    loading: coreLoadingRaw,
    error: coreError,
    refetch: refetchCore,
  } = useQuery<TaskCoreQuery>(TaskCore, {
    variables: taskQueryVariables(taskId),
    skip: skipCore,
    fetchPolicy: 'cache-and-network',
  })
  const publicTask = ssrSeeded ? initialTask : (coreData?.task ?? null)
  const coreNotFound =
    !skipCore &&
    (saysTaskNotFound(coreError) ||
      (!coreLoadingRaw &&
        coreData !== undefined &&
        coreData.task == null &&
        !coreError))
  const coreFailed = Boolean(coreError) && !saysTaskNotFound(coreError)
  const settledEmpty = ssrSeeded ? publicTask == null : coreNotFound
  const pending = publicTask == null && !coreFailed && !settledEmpty
  const detailError = coreFailed
    ? coreError instanceof Error
      ? coreError
      : new Error('Failed to load task')
    : null

  // Viewer-scoped task data + quotes: one client fetch after the public
  // shell paints. Guests still receive the public quotes list; authenticated
  // viewers get orders, timeline, contact, exact address, and live status.
  // Polls while an order is live.
  const {
    data: clientTaskData,
    loading: clientTaskLoadingRaw,
    error: clientTaskError,
    refetch: refetchClientTask,
  } = useQuery<TaskQuery>(Task, {
    variables: taskQueryVariables(taskId),
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
  })
  const clientTask = (clientTaskData?.task ?? null) as TaskClientRecord | null
  const clientTaskLoading = Boolean(clientTaskLoadingRaw && !clientTask)
  const clientTaskLoaded = Boolean(clientTask)
  const clientTaskFailed =
    Boolean(clientTaskError) &&
    !clientTask &&
    !clientTaskLoadingRaw &&
    !saysTaskNotFound(clientTaskError)
  // A suspended person has no account to load, and a banner that says why.
  const accountFailed =
    isAuthenticated &&
    !me &&
    !meLoading &&
    Boolean(meError) &&
    !isAccountDisabledError(meError)
  const viewerLoadFailed = clientTaskFailed || accountFailed
  // The request still carries the owner's token; a guest preview keeps only
  // what the public (signed-out) response exposes: status and quotes.
  const viewerTask = asGuest ? null : clientTask

  // A reopened task (BE-108) keeps its old, cancelled booking: use the
  // current one, or none while it is open again.
  const liveOrder: OrderItem | null = currentTaskOrder(
    viewerTask?.orders ?? [],
    viewerTask?.status,
  )
  const shouldPollLiveOrder = Boolean(
    isAuthenticated && liveOrder && !isOrderClosed(liveOrder.status),
  )
  useQuery<TaskQuery>(Task, {
    variables: taskQueryVariables(taskId),
    skip: !shouldPollLiveOrder,
    pollInterval: ORDER_POLL_MS,
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: false,
  })

  const quotes = clientTask?.quotes ?? EMPTY_QUOTES
  const quotesLoading = clientTaskLoading
  const viewerLoading = clientTaskLoading

  // Merge: public SSR meta + client Task.gql (viewer fields + quotes).
  const task = useMemo<TaskDetailRecord | null>(() => {
    if (!publicTask) return null
    return {
      ...publicTask,
      status: clientTask?.status ?? publicTask.status,
      quotes,
      // The owner's guest preview reads the Activity log as a guest would.
      timeline: asGuest
        ? taskTimelineAsGuest(clientTask?.timeline, publicTask.poster?.id)
        : (viewerTask?.timeline ?? []),
      orders: viewerTask?.orders ?? [],
      suspension: viewerTask?.suspension ?? null,
      // Public, so the owner's guest preview reads it too; Reopen is the
      // owner's alone, so the preview never gets it.
      bookingStatus: clientTask?.bookingStatus ?? TaskBookingStatus.None,
      canReopen: viewerTask?.canReopen ?? false,
      quoteInvitations: viewerTask?.quoteInvitations ?? null,
      quoteInvitationLimit: viewerTask?.quoteInvitationLimit ?? null,
      quoteInvitationsLeft: viewerTask?.quoteInvitationsLeft ?? null,
      viewerQuoteInvitation: viewerTask?.viewerQuoteInvitation ?? null,
      location:
        viewerTask?.location ??
        (publicTask.location
          ? { ...publicTask.location, address: null }
          : null),
      poster:
        viewerTask?.poster ??
        (publicTask.poster
          ? {
              ...publicTask.poster,
              email: null,
              profile: publicTask.poster.profile
                ? { ...publicTask.poster.profile, contactNumber: null }
                : null,
            }
          : null),
    } as TaskDetailRecord
  }, [publicTask, clientTask, viewerTask, quotes, asGuest])

  const refetch = useCallback(() => {
    if (!skipCore) void refetchCore()
    void refetchClientTask()
    if (accountFailed) void refetchMe()
  }, [accountFailed, refetchClientTask, refetchCore, refetchMe, skipCore])

  // The card pinned in a thread has no Try again: what the connection kept
  // back is asked for again as soon as the API answers something.
  const clientTaskLost = clientTaskFailed && isConnectionError(clientTaskError)
  useEffect(() => {
    if (clientTaskLost) whenApiAnswers(refetchClientTask)
  }, [clientTaskLost, refetchClientTask])

  const myOrder = liveOrder

  // Done/Failed open at the booked start: re-render then without polling.
  const bookedStartMs = myOrder
    ? new Date(String(myOrder.bookedStart)).getTime()
    : Number.NaN
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    if (!Number.isFinite(bookedStartMs) || bookedStartMs <= nowMs) return
    const timer = window.setTimeout(
      () => setNowMs(Date.now()),
      Math.min(bookedStartMs - nowMs + 250, MAX_TIMER_MS),
    )
    return () => window.clearTimeout(timer)
  }, [bookedStartMs, nowMs])
  const orderClose = useMemo(
    () => (myOrder ? orderCloseView(myOrder, new Date(nowMs)) : null),
    [myOrder, nowMs],
  )
  const orderLoading = viewerLoading

  const myQuote = useMemo(() => {
    if (!me || !task) return null
    return task.quotes.find((quote) => quote.workerUserId === me.id) ?? null
  }, [me, task])

  const permissions = useMemo(
    () =>
      getTaskDetailPermissions({
        task,
        myOrder,
        me,
        myQuote,
        isAuthenticated,
      }),
    [task, myOrder, me, myQuote, isAuthenticated],
  )

  const reviewEnabled = canReviewOrder({
    userId: me?.id,
    posterId: task?.poster?.id,
    order: myOrder,
    taskCancelled: permissions.isCancelled,
  })
  const orderReview = useOrderReviewState(myOrder?.id ?? null, reviewEnabled)
  const viewerHasSubmittedReview = orderReview.viewerHasSubmittedReview

  const setActiveTab = useCallback(
    (tab: TaskDetailTab, options?: { hash?: string; scrollId?: string }) => {
      setExplicitTab(tab)
      writeTaskDetailHash(options?.hash ?? tab)
      const scrollId = options?.scrollId
      if (!scrollId || typeof document === 'undefined') return
      requestAnimationFrame(() => {
        document.getElementById(scrollId)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })
    },
    [],
  )

  const sortedQuotes = useMemo(() => {
    if (!task) return []
    if (!permissions.isOwner) return [...task.quotes]
    return [...task.quotes].sort((a, b) => {
      const ap = priceToPence(a.price)
      const bp = priceToPence(b.price)
      if (ap == null && bp == null) return 0
      if (ap == null) return 1
      if (bp == null) return -1
      return ap - bp
    })
  }, [permissions.isOwner, task])

  const lowestPricePence = useMemo(() => {
    if (!permissions.isOwner || sortedQuotes.length === 0) return null
    let min: number | null = null
    for (const quote of sortedQuotes) {
      const pence = priceToPence(quote.price)
      if (pence == null) continue
      if (min == null || pence < min) min = pence
    }
    return min
  }, [permissions.isOwner, sortedQuotes])

  const refreshPageData = useCallback(() => {
    router.refresh()
  }, [router])

  const [addQuote, { loading: quoting }] =
    useMutation<AddQuoteMutation>(AddQuote)
  const [acceptQuote] = useMutation<AcceptQuoteMutation>(AcceptQuote)
  const [cancelTask, { loading: cancelingTask }] =
    useMutation<CancelTaskMutation>(CancelTask)
  const [withdrawQuote, { loading: withdrawingQuote }] =
    useMutation<WithdrawQuoteMutation>(WithdrawQuote)
  const [reopenTask, { loading: reopeningTask }] =
    useMutation<ReopenTaskMutation>(ReopenTask)
  const apollo = useApolloClient()
  const messages = useMessagesOptional()

  const onSubmitQuote = useCallback(async () => {
    setQuoteError(null)
    setQuoteNeedsChecks(false)
    setQuoteSuccess(null)
    const p = t.provider

    if (!task) {
      setQuoteError(p.taskNotLoaded)
      return false
    }

    if (quotesLoading) {
      setQuoteError(p.quotesLoading)
      return false
    }

    if (!isAuthenticated) {
      const onQuoteFlow = pathname === `/tasks/${taskId}/quote`
      const next = onQuoteFlow
        ? `/tasks/${taskId}/quote`
        : `/tasks/${task.id}#task-quote`
      capture(EVENTS.login_gate, {
        route: pathname,
        gate_reason: 'send_quote',
        task_id: taskId,
      })
      router.push(`/login?next=${encodeURIComponent(next)}`)
      return false
    }

    if (!permissions.hasWorkerProfile && !myQuote) {
      setQuoteError(p.needWorkerProfile)
      const onQuoteFlow = pathname === `/tasks/${taskId}/quote`
      const next = onQuoteFlow
        ? `/tasks/${taskId}/quote`
        : `/tasks/${task.id}#task-quote`
      router.push(workerSetupHref(next))
      return false
    }

    if (!permissions.canSubmitQuote) {
      setQuoteError(p.notAcceptingQuotes)
      return false
    }

    // Every reason is said beside the button that was pressed (`quoteError`),
    // so none of them opens a pop-up as well.
    if (me && !isEmailVerified(me)) {
      setQuoteError(p.verifyEmailBeforeQuote)
      return false
    }

    const slots = quoteSlots.length > 0 ? quoteSlots : []
    if (
      slots.length === 0 ||
      validateTimeSlotDrafts(slots).some((error) => error != null)
    ) {
      setQuoteError(p.slotsInvalid)
      return false
    }

    try {
      const result = await addQuote({
        variables: {
          input: {
            taskId: task.id,
            price: {
              amount: (Number(quoteAmountInput) || 0) / 100,
              currency: Currency.Gbp,
            },
            message: quoteMessageInput.trim() || undefined,
            proposedSlots: timeSlotInputsFromDrafts(slots),
          },
        },
        // Refetch by operation name so active `/quotes` queries refresh
        // regardless of their filter/sort variables.
        refetchQueries: ['MyQuotes'],
      })

      if (!result.data?.addQuote?.id) {
        throw new Error(p.quoteFailed)
      }

      trackFlowSucceeded(EVENTS.quote_send_success, {
        task_id: task.id,
        quote_id: result.data.addQuote.id,
        ...invitedProperty(task),
      })
      setQuoteSuccess(p.quoteSentSuccess)
      // The quote flow ends on the task's page, whose status block says
      // "Quote sent" ("Quote updated" for a change) and plays the moment
      // (motion group C, Ryan 22 Nov): the block is the confirmation, so
      // there is no pop-up as well.
      markTaskMoment(
        postedMomentStorage(),
        task.id,
        permissions.hasPendingQuote ? 'quoteUpdated' : 'quoteSent',
      )
      refreshPageData()
      return true
    } catch (error: unknown) {
      trackFlowFailed(EVENTS.quote_send_fail, error, {
        flow: 'quote_send',
        action: 'onSubmitQuote',
        operation: 'AddQuote',
        route: pathname,
        extra: { task_id: taskId },
      })
      setQuoteError(serverError(error, p.quoteFailed))
      setQuoteNeedsChecks(
        getGraphQLErrorCode(error) === 'WORKER_VERIFICATION_REQUIRED',
      )
      if (isWorkerQuoteLimitError(error)) {
        capture(EVENTS.quote_limit_reached, { task_id: task.id })
      }
      return false
    }
  }, [
    addQuote,
    isAuthenticated,
    me,
    myQuote,
    pathname,
    permissions.canSubmitQuote,
    permissions.hasPendingQuote,
    permissions.hasWorkerProfile,
    quoteAmountInput,
    quoteMessageInput,
    quoteSlots,
    quotesLoading,
    refreshPageData,
    router,
    serverError,
    t.provider,
    task,
    taskId,
  ])

  const onAcceptQuote = useCallback(
    async (quoteId: string, selectedSlotId: string) => {
      if (!task || !permissions.canAcceptQuote) return
      const p = t.provider

      setAcceptError(null)
      setAcceptingQuoteId(quoteId)

      try {
        const result = await acceptQuote({
          variables: { input: { quoteId, selectedSlotId } },
        })
        const order = result.data?.acceptQuote?.order
        if (!order?.id) {
          throw new Error(p.acceptFailed)
        }
        // On the task's page the status block turns to the booking and
        // plays the moment (motion group C, Ryan 22 Nov), so there is no
        // pop-up as well. A surface without that block (the conversation)
        // keeps the pop-up.
        if (confirmWithToast) {
          showAppToast({
            title: p.quoteAcceptedTitle,
            type: 'success',
          })
        } else {
          markTaskMoment(postedMomentStorage(), task.id, 'quoteAccepted')
        }
        trackFlowSucceeded(EVENTS.quote_accept_success, {
          task_id: task.id,
          quote_id: quoteId,
          order_id: order.id,
        })
        refreshPageData()
        // The new order lives on the viewer's Task query; router.refresh()
        // only re-runs the server render, so refetch it too (FE-324).
        void refetchClientTask()
        setActiveTab(TASK_DETAIL_TAB.overview, {
          hash: 'task-order',
          scrollId: 'task-order',
        })
      } catch (error: unknown) {
        trackFlowFailed(EVENTS.quote_accept_fail, error, {
          flow: 'quote_accept',
          action: 'onAcceptQuote',
          operation: 'AcceptQuote',
          extra: { task_id: task?.id, quote_id: quoteId },
        })
        setAcceptError(serverError(error, p.acceptFailed))
        // Suspended meanwhile (BE-108): show the frozen quote or task.
        if (isStaleTaskError(error)) void refetchClientTask()
      } finally {
        setAcceptingQuoteId(null)
      }
    },
    [
      acceptQuote,
      confirmWithToast,
      permissions.canAcceptQuote,
      refetchClientTask,
      refreshPageData,
      serverError,
      setActiveTab,
      t.provider,
      task,
    ],
  )

  const runOrderAction = useCallback(
    async (action: OrderAction) => {
      // A dispute is also open on a paid (completed) invoice; every other
      // action needs a live booking.
      const allowed =
        action.type === 'disputeInvoice'
          ? Boolean(myOrder?.canDisputeInvoice) && !permissions.isFrozen
          : permissions.showOrderActions
      if (!myOrder || !allowed || orderActionBusyRef.current) return false
      orderActionBusyRef.current = true
      const sayError = errorSayer()
      const c = t.close
      const spec = orderActionSpec(action, myOrder.id)
      const failEvent =
        action.type === 'sendInvoice'
          ? EVENTS.job_done_fail
          : action.type === 'markInvoicePaid'
            ? EVENTS.order_confirm_fail
            : action.type === 'disputeInvoice'
              ? EVENTS.invoice_dispute_fail
              : action.type === 'markOnTheWay'
                ? EVENTS.order_on_the_way_fail
                : spec.flow === 'order_reschedule'
                  ? EVENTS.order_reschedule_fail
                  : EVENTS.order_cancel_fail
      setJobActionError(null)
      setOrderActionPending(action.type)
      try {
        const result = await apollo.mutate<
          Record<string, { id: string; status: OrderStatus } | null>
        >({ mutation: spec.document, variables: spec.variables })
        const order = result.data?.[spec.field]
        if (!order?.id) throw new Error(c.actionFailed)

        const props = {
          order_id: myOrder.id,
          task_id: taskId,
          action: action.type,
          status: order.status,
        }
        // The funnel's names: sending the invoice is `job_done`, marking it
        // paid (the booking completes) is `order_confirm`.
        if (action.type === 'sendInvoice') {
          trackFlowSucceeded(EVENTS.job_done_success, props)
        } else if (action.type === 'markInvoicePaid') {
          trackFlowSucceeded(EVENTS.order_confirm_success, props)
        } else if (action.type === 'disputeInvoice') {
          trackFlowSucceeded(EVENTS.invoice_dispute_success, props)
        } else if (action.type === 'markOnTheWay') {
          trackFlowSucceeded(EVENTS.order_on_the_way_success, props)
        } else {
          trackFlowSucceeded(
            spec.flow === 'order_reschedule'
              ? EVENTS.order_reschedule_success
              : EVENTS.order_cancel_success,
            props,
          )
        }

        const title = orderActionToast(
          action.type,
          order.status,
          t,
          task
            ? orderCounterpart(task, myOrder, permissions.isOwner, t).name
            : '',
        )
        showAppToast({ title, type: 'success' })
        refreshPageData()
        // The Activity log (FE-372): the poll stops once the order closes.
        void refetchClientTask()
        return true
      } catch (error: unknown) {
        trackFlowFailed(failEvent, error, {
          flow: spec.flow,
          action: action.type,
          operation: spec.field,
          extra: { order_id: myOrder.id, task_id: taskId },
        })
        const message = serverError(error, c.actionFailed)
        setJobActionError(message)
        sayError(message)
        // Someone else changed the order first, or it was frozen by a
        // suspension: show its latest state.
        if (isStaleTaskError(error)) void refetchClientTask()
        return false
      } finally {
        orderActionBusyRef.current = false
        setOrderActionPending(null)
      }
    },
    [
      apollo,
      myOrder,
      permissions.isFrozen,
      permissions.isOwner,
      permissions.showOrderActions,
      refetchClientTask,
      refreshPageData,
      serverError,
      t,
      task,
      taskId,
    ],
  )

  // Cancel the task, once `CancelTaskDialog` has asked. Resolves true once
  // cancelled; a failure is said in the dialog, which stays open.
  const onCancelTask = useCallback(async () => {
    if (!task || !permissions.canCancelTask) return false
    const p = t.provider
    const sayError = errorSayer()

    setCancelError(null)
    try {
      const result = await cancelTask({ variables: { taskId: task.id } })
      if (!result.data?.cancelTask?.id) {
        throw new Error(p.cancelFailed)
      }
      refreshPageData()
      // The "cancelled the task" Activity line (FE-372).
      void refetchClientTask()
      return true
    } catch (error: unknown) {
      const message = serverError(error, p.cancelFailed)
      setCancelError(message)
      sayError(message)
      if (isStaleTaskError(error)) void refetchClientTask()
      return false
    }
  }, [
    cancelTask,
    permissions.canCancelTask,
    refetchClientTask,
    refreshPageData,
    serverError,
    t.provider,
    task,
  ])

  // Reopen for quotes (BE-108, BE-113) when the API says it would work
  // (`Task.canReopen`): a cancelled task, a booking that was cancelled, or a
  // booking whose worker is suspended (the API cancels that booking). The
  // dialogs confirm first.
  const onReopenTask = useCallback(async () => {
    if (!task || !permissions.canReopen) return false
    const from = taskReopenFrom({ taskStatus: task.status, order: myOrder })
    const sayError = errorSayer()
    try {
      const result = await reopenTask({
        variables: { taskId: task.id },
        // My tasks lists it under Open again.
        refetchQueries: ['MyRequests', 'MyOrders'],
      })
      if (!result.data?.reopenTask?.id) throw new Error(t.close.actionFailed)
      trackFlowSucceeded(EVENTS.task_reopened, { task_id: task.id, from })
      showAppToast({ title: t.reopen.toast, type: 'success' })
      refreshPageData()
      // Status, the quotes back on offer, the old booking and the Activity
      // line; then the Messages inbox, whose threads name the task's state.
      refetch()
      messages?.refetchThreads()
      return true
    } catch (error: unknown) {
      trackFlowFailed(EVENTS.task_reopen_fail, error, {
        flow: 'task_reopen',
        action: 'onReopenTask',
        operation: 'ReopenTask',
        extra: {
          task_id: task.id,
          from,
          error_code: getGraphQLErrorCode(error) ?? 'unknown',
        },
      })
      sayError(serverError(error, t.close.actionFailed))
      // Whatever stopped it (a suspension, already open), show it as it is.
      void refetchClientTask()
      return false
    }
  }, [
    messages,
    myOrder,
    permissions.canReopen,
    refetch,
    refetchClientTask,
    refreshPageData,
    reopenTask,
    serverError,
    t.close.actionFailed,
    t.reopen.toast,
    task,
  ])

  // Withdraw the viewer's quote, once `WithdrawQuoteDialog` has asked. Resolves
  // true once withdrawn; a failure is said in the dialog, which stays open.
  const onWithdrawQuote = useCallback(async () => {
    // Any pending quote can go, even once someone else is booked (BE-113),
    // but nothing on a suspended task can change (BE-108).
    if (!myQuote || !permissions.canWithdrawQuote) return false
    const p = t.provider
    const sayError = errorSayer()

    setQuoteError(null)
    try {
      const result = await withdrawQuote({
        variables: { quoteId: myQuote.id },
        refetchQueries: ['MyQuotes'],
      })
      if (!result.data?.withdrawQuote?.id) {
        throw new Error(p.withdrawQuoteFailed)
      }
      showAppToast({
        title: p.quoteWithdrawnTitle,
        description: p.quoteWithdrawnSuccess,
        type: 'success',
      })
      void refetchClientTask()
      return true
    } catch (error: unknown) {
      const message = serverError(error, p.withdrawQuoteFailed)
      setQuoteError(message)
      sayError(message)
      return false
    }
  }, [
    myQuote,
    permissions.canWithdrawQuote,
    refetchClientTask,
    serverError,
    t.provider,
    withdrawQuote,
  ])

  const scrollToQuoteForm = useCallback(() => {
    if (typeof document === 'undefined') return
    document.getElementById('task-quote')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }, [])

  // The view stays `loading` until this is true: before that the permission
  // flags are guest-shaped defaults, not the confirmed viewer state.
  const statusReady = Boolean(
    clientTaskLoaded && (!isAuthenticated || !meLoadingResolved),
  )

  const locationAccess = taskLocationAccess({
    guestView: !isAuthenticated,
    // Signed out is ready once the task has loaded; signed in waits for the
    // confirmed viewer (their quote, order and me).
    viewerReady: isAuthenticated ? statusReady : Boolean(task),
    meId: me?.id,
    posterId: task?.poster?.id,
    myQuoteStatus: myQuote?.status,
    myOrderStatus: workerOrderStatus(myOrder, me?.id),
  })

  const resolvedTab = explicitTab ?? TASK_DETAIL_TAB.overview
  const activeTab = resolvedTab

  // One Messages thread per task (BE-81); the inbox until it is known.
  const messageThreads = messages?.threads
  const taskThreadHref = useMemo(() => {
    const thread = task
      ? messageThreads?.find((row) => row.task?.id === task.id)
      : null
    return thread ? `/messages/${thread.id}` : MESSAGES_HREF
  }, [messageThreads, task])

  const view = useMemo(
    () =>
      getTaskDetailView(
        statusReady && task
          ? {
              status: task.status,
              bookingStatus: task.bookingStatus,
              posterId: task.poster?.id ?? null,
              quotes: task.quotes,
            }
          : null,
        myOrder,
        me
          ? {
              userId: me.id,
              hasWorkerProfile: permissions.hasWorkerProfile,
              canMarkOnTheWay: permissions.canMarkOnTheWay,
            }
          : null,
        new Date(nowMs),
      ),
    [
      statusReady,
      task,
      myOrder,
      me,
      permissions.hasWorkerProfile,
      permissions.canMarkOnTheWay,
      nowMs,
    ],
  )

  // Asked to quote and not yet "Not for me", on the worker's open, not-quoted
  // view (FE-507): the note by Send quote.
  const viewerInvitation = task?.viewerQuoteInvitation ?? null
  const invitedBy =
    view === 'worker.open.notQuoted' &&
    viewerInvitation &&
    !viewerInvitation.dismissed
      ? viewerInvitation.customerName
      : null

  const mainCta = useMemo(
    () =>
      task
        ? buildTaskDetailMainCta({
            // Not one the API would refuse: a suspension (BE-108), or a
            // reopen it doesn't offer (BE-113).
            // An owner with Slashie Pro gets Find worker in place of
            // Preview (FE-603), and any owner Compare quotes once a quote
            // arrives (FE-682). What gives way moves to Help & actions
            // (`menuActions`).
            action: withFindWorker(
              availablePrimaryAction(TASK_DETAIL_VIEWS[view].primaryAction, {
                isSuspended: permissions.isSuspended,
                isFrozen: permissions.isFrozen,
                canReopen: permissions.canReopen,
                viewerHasSubmittedReview,
              }),
              { hasPro: accountPro, isSuspended: permissions.isSuspended },
            ),
            task,
            order: myOrder,
            myQuote,
            isOwner: permissions.isOwner,
            viewerHasSubmittedReview,
            invitedBy,
            messageHref: taskThreadHref,
            copy: t,
            budgetCopy,
            paymentCopy,
            dateLocale,
          })
        : null,
    [
      view,
      task,
      myOrder,
      myQuote,
      permissions.isOwner,
      permissions.isSuspended,
      permissions.isFrozen,
      permissions.canReopen,
      accountPro,
      viewerHasSubmittedReview,
      invitedBy,
      taskThreadHref,
      t,
      budgetCopy,
      paymentCopy,
      dateLocale,
    ],
  )

  const mainAction = mainCta?.action ?? null
  const menuActions = useMemo(
    () => displacedMainActions(mainAction, { hasPro: accountPro }),
    [mainAction, accountPro],
  )

  const value = useMemo(
    () => ({
      permissions,
      view,
      activeTab,
      mainCta,
      menuActions,
      taskThreadHref,
      viewerHasSubmittedReview,
      orderReview,
      taskId,
      task,
      seed,
      pending,
      error: detailError,
      refetch,
      myOrder,
      orderClose,
      orderLoading,
      viewerLoading,
      statusReady,
      viewerLoadFailed,
      locationAccess,
      quotesLoading,
      me,
      meLoading: meLoadingResolved,
      isAuthenticated,
      myQuote,
      sortedQuotes,
      lowestPricePence,
      workerBillingLoading,
      hasPro,
      quotesRemainingThisMonth,
      quoteLimitReached,
      quoteAmountInput,
      quoteMessageInput,
      quoteSlots,
      setQuoteAmountInput,
      setQuoteMessageInput,
      setQuoteSlots,
      quoteError,
      quoteNeedsChecks,
      quoteSuccess,
      acceptError,
      cancelError,
      jobActionError,
      acceptingQuoteId,
      quoting,
      cancelingTask,
      orderActionPending,
      onSubmitQuote,
      onAcceptQuote,
      runOrderAction,
      invoiceDialog,
      openInvoiceDialog,
      closeInvoiceDialog,
      onTheWayOpen,
      setOnTheWayOpen,
      onCancelTask,
      onReopenTask,
      reopeningTask,
      onWithdrawQuote,
      withdrawingQuote,
      scrollToQuoteForm,
      setActiveTab,
    }),
    [
      permissions,
      view,
      activeTab,
      mainCta,
      menuActions,
      taskThreadHref,
      viewerHasSubmittedReview,
      orderReview,
      taskId,
      task,
      seed,
      pending,
      detailError,
      refetch,
      myOrder,
      orderClose,
      orderLoading,
      viewerLoading,
      statusReady,
      viewerLoadFailed,
      locationAccess,
      quotesLoading,
      me,
      meLoadingResolved,
      isAuthenticated,
      myQuote,
      sortedQuotes,
      lowestPricePence,
      workerBillingLoading,
      hasPro,
      quotesRemainingThisMonth,
      quoteLimitReached,
      quoteAmountInput,
      quoteMessageInput,
      quoteSlots,
      quoteError,
      quoteNeedsChecks,
      quoteSuccess,
      acceptError,
      cancelError,
      jobActionError,
      acceptingQuoteId,
      quoting,
      cancelingTask,
      orderActionPending,
      onSubmitQuote,
      onAcceptQuote,
      runOrderAction,
      invoiceDialog,
      openInvoiceDialog,
      closeInvoiceDialog,
      onTheWayOpen,
      onCancelTask,
      onReopenTask,
      reopeningTask,
      onWithdrawQuote,
      withdrawingQuote,
      scrollToQuoteForm,
      setActiveTab,
    ],
  )

  const isClient = useSyncExternalStore(
    subscribeNoop,
    clientSnapshot,
    serverSnapshot,
  )
  const authReadyForTaskView = !isAuthenticated || !meLoadingResolved
  const canCaptureTaskView =
    captureView && isClient && Boolean(task) && authReadyForTaskView

  return (
    <TaskDetailContext.Provider value={value}>
      <div ref={onMembershipRefreshMount} hidden aria-hidden />
      {canCaptureTaskView && task ? (
        <TaskDetailViewCapture
          taskId={task.id}
          taskSlug={taskId}
          isOwner={permissions.isOwner}
          hasWorkerProfile={permissions.hasWorkerProfile}
          isAuthenticated={isAuthenticated}
        />
      ) : null}
      {children}
      <InvoiceDialogHost />
      <OnTheWayDialog />
    </TaskDetailContext.Provider>
  )
}

export {
  useTaskDetail,
  useTask,
  usePending,
  useSeed,
} from './TaskDetailContext'
