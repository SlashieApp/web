'use client'

import { Box } from '@chakra-ui/react'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { LuUndo2 } from 'react-icons/lu'

import { SessionLoading } from '@/app/(auth)/components/ui/SessionLoading'
import { isEmailVerified } from '@/app/(auth)/helpers/emailVerification'
import { workerSetupHref } from '@/app/(stepflow)/worker/setup/helpers/workerSetupHref'
import { WithdrawQuoteDialog } from '@/app/(task)/tasks/[slug]/components/overview/TaskConfirmDialogs'
import { QuoteLimitPaywall } from '@/app/(task)/tasks/[slug]/components/quotes/QuoteLimitPaywall'
import { TaskNotFoundCard } from '@/app/(task)/tasks/[slug]/components/ui/TaskNotFoundCard'
import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import taskDetailBag from '@/app/(task)/tasks/[slug]/i11n.json'
import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { useI11n } from '@/i18n/useI11n'
import { hitAreaGrowth } from '@/theme/styles'
import { poundsText } from '@/utils/poundsInput'
import { isAcceptedQuoteStatus } from '@/utils/taskJobSchedule'
import { timeSlotDraftFromSlot } from '@/utils/timeSlots'
import { Button, Link } from '@ui'

import quoteBag from '../i11n.json'
import { getQuoteView } from '../views/getQuoteView'
import { TaskQuoteScreen } from './TaskQuoteScreen'
import { TaskQuoteGateView } from './ui/shared/TaskQuoteGateView'
import { TaskQuoteSummaryCard } from './ui/shared/TaskQuoteSummaryCard'

/**
 * The quote page: one situation from `getQuoteView` (see views/README.md),
 * drawn here. Every refusal is a card that says why.
 */
export function TaskQuoteFlow() {
  const router = useRouter()
  const localize = useLocalizedHref()
  const {
    taskId: routeTaskId,
    task,
    pending,
    error,
    viewerLoadFailed,
    refetch,
    permissions,
    myQuote,
    me,
    isAuthenticated,
    meLoading,
    quoteLimitReached,
    quoteSuccess,
    setQuoteAmountInput,
    setQuoteMessageInput,
    setQuoteSlots,
    withdrawingQuote,
  } = useTaskDetail()
  const t = useI11n(taskDetailBag)
  const copy = useI11n(quoteBag)
  const { gate } = copy

  const [filledFrom, setFilledFrom] = useState<string | null>(null)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawn, setWithdrawn] = useState(false)

  const now = {
    view: getQuoteView({
      task: task ? 'ready' : pending ? 'loading' : 'missing',
      loadFailed: viewerLoadFailed || (!task && Boolean(error)),
      isAuthenticated,
      accountLoading: meLoading,
      emailVerified: !me || isEmailVerified(me),
      quoteAccepted: myQuote ? isAcceptedQuoteStatus(myQuote.status) : false,
      quoteLimitReached,
      permissions,
    }),
    quote: permissions.hasPendingQuote ? myQuote : null,
  }
  // Sent or withdrawn, the page is on its way to the task: it keeps what it
  // showed, so the fresh data does not flash another card on the way out.
  const leaving = Boolean(quoteSuccess) || withdrawn
  const [shown, setShown] = useState(now)
  if (!leaving && (shown.view !== now.view || shown.quote !== now.quote)) {
    setShown(now)
  }
  const { view, quote } = leaving ? shown : now

  // The quote being updated goes into the form before the form is drawn.
  // Sending it again replaces it: the latest one wins.
  const fillFromQuote = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !quote || filledFrom === quote.id) return
      setQuoteAmountInput(
        quote.price ? String(Math.round(quote.price.amount * 100)) : '',
      )
      setQuoteMessageInput(quote.message ?? '')
      // Slot ids are reissued on every addQuote; keep the still-future times.
      setQuoteSlots(
        quote.proposedSlots.flatMap((slot) => {
          const draft = timeSlotDraftFromSlot(slot)
          return draft ? [draft] : []
        }),
      )
      setFilledFrom(quote.id)
    },
    [
      filledFrom,
      quote,
      setQuoteAmountInput,
      setQuoteMessageInput,
      setQuoteSlots,
    ],
  )

  const backToTask = `/tasks/${task?.id || routeTaskId}`
  // Where each check brings them back to, for the next one.
  const quotePath = `${backToTask}/quote`

  switch (view) {
    case 'loading':
      return <SessionLoading />

    case 'loadFailed':
      return (
        <TaskQuoteGateView
          title={t.error.heading}
          description={t.error.description}
          backHref={backToTask}
        >
          <Button type="button" w="full" size="form" onClick={refetch}>
            {t.error.retry}
          </Button>
        </TaskQuoteGateView>
      )

    case 'notFound':
      return (
        <TaskNotFoundCard
          fullPage
          heading={copy.notFoundTitle}
          description={copy.notFoundDescription}
          browseLabel={copy.notFoundBrowse}
        />
      )

    case 'owner':
      return (
        <TaskQuoteGateView
          title={gate.ownerTitle}
          description={gate.ownerBody}
          backHref={backToTask}
          backOnly
        >
          <TaskQuoteSummaryCard />
        </TaskQuoteGateView>
      )

    case 'accepted':
      return (
        <TaskQuoteGateView
          title={gate.acceptedTitle}
          description={gate.acceptedBody}
          backHref={backToTask}
          backOnly
        >
          <TaskQuoteSummaryCard />
        </TaskQuoteGateView>
      )

    case 'closed':
      return (
        <TaskQuoteGateView
          title={gate.closedTitle}
          description={gate.closedBody}
          backHref={backToTask}
          backOnly
        >
          <TaskQuoteSummaryCard />
        </TaskQuoteGateView>
      )

    case 'cannotSend':
      return (
        <TaskQuoteGateView
          title={gate.cannotSendTitle}
          description={
            permissions.atCap ? gate.cannotSendBooked : gate.cannotSendBody
          }
          backHref={backToTask}
          backOnly
        >
          <TaskQuoteSummaryCard />
        </TaskQuoteGateView>
      )

    case 'guest':
      return (
        <TaskQuoteGateView
          title={t.cta.sendQuote}
          description={gate.signInBody}
          backHref={backToTask}
        >
          <TaskQuoteSummaryCard />
          <Button asChild w="full" size="form">
            <Link
              href={`/login?next=${encodeURIComponent(quotePath)}`}
              _hover={{ textDecoration: 'none' }}
            >
              {gate.logIn}
            </Link>
          </Button>
        </TaskQuoteGateView>
      )

    case 'verifyEmail':
      return (
        <TaskQuoteGateView
          title={gate.verifyEmailTitle}
          description={t.provider.verifyEmailBeforeQuote}
          backHref={backToTask}
        >
          <TaskQuoteSummaryCard />
          <Button asChild w="full" size="form">
            <Link
              href={`/verify-email/sent?next=${encodeURIComponent(quotePath)}`}
              _hover={{ textDecoration: 'none' }}
            >
              {gate.checkInbox}
            </Link>
          </Button>
        </TaskQuoteGateView>
      )

    case 'workerProfile':
      return (
        <TaskQuoteGateView
          title={t.cta.sendQuote}
          description={gate.workerProfileBody}
          backHref={backToTask}
        >
          <TaskQuoteSummaryCard />
          <Button asChild w="full" size="form">
            <Link
              href={workerSetupHref(quotePath)}
              _hover={{ textDecoration: 'none' }}
            >
              {gate.createWorkerProfile}
            </Link>
          </Button>
        </TaskQuoteGateView>
      )

    case 'limitReached':
      return (
        <TaskQuoteGateView
          title={t.cta.sendQuote}
          description={gate.limitBody}
          backHref={backToTask}
        >
          <TaskQuoteSummaryCard />
          <QuoteLimitPaywall />
        </TaskQuoteGateView>
      )

    case 'newQuote':
      return <TaskQuoteScreen backToTask={backToTask} />

    case 'editQuote':
      return (
        <Box ref={fillFromQuote}>
          {quote && filledFrom === quote.id ? (
            <TaskQuoteScreen
              key={quote.id}
              backToTask={backToTask}
              sentPounds={poundsText(quote.price?.amount)}
              footer={
                <Button
                  type="button"
                  variant="ghost"
                  color="status.danger.fg"
                  alignSelf="flex-start"
                  px={0}
                  // A line of text, 20 under the form like any field group
                  // (the stack above sets it); it is 44 to tap, reaching into
                  // the gaps around it.
                  h="auto"
                  minH={0}
                  borderWidth={0}
                  lineHeight="20px"
                  {...hitAreaGrowth(20)}
                  loading={withdrawingQuote}
                  onClick={() => setWithdrawOpen(true)}
                >
                  <LuUndo2 />
                  {t.actions.withdrawQuote}
                </Button>
              }
            />
          ) : null}
          <WithdrawQuoteDialog
            open={withdrawOpen}
            onOpenChange={setWithdrawOpen}
            onWithdrawn={() => {
              setWithdrawn(true)
              router.replace(localize(backToTask))
            }}
          />
        </Box>
      )
  }
}
