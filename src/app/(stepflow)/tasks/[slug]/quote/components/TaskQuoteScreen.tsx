'use client'

import { useRouter } from 'next/navigation'
import { type ReactNode, useCallback, useRef, useState } from 'react'

import { AppStatusBanners } from '@/app/(auth)/components/ui/AppStatusBanners'
import { useDiscardChanges } from '@/app/(stepflow)/useDiscardChanges'
import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { focusMissingTime } from '@/ui/TimeSlotPicker'
import { parsePoundsText } from '@/utils/poundsInput'
import { formatPriceAmount } from '@/utils/price'
import { validateTimeSlotDrafts } from '@/utils/timeSlots'
import { Link, StepFlowHeader, StepFlowLayout } from '@ui'

import {
  QUOTE_MESSAGE_MAX,
  type QuoteDraft,
  quoteDraftChanged,
} from '../helpers/quoteDraft'
import bag from '../i11n.json'
import { TaskQuoteTaskDetailPanel } from './ui/shared/TaskQuoteTaskDetailPanel'
import { TaskQuoteStepContent } from './ui/steps/TaskQuoteStepContent'

type TaskQuoteScreenProps = {
  backToTask: string
  /**
   * The price of the quote being updated, as the field shows it ("61.50"). Its
   * message and times are already in the provider when the screen opens.
   * Without it the screen sends a new quote.
   */
  sentPounds?: string
  /** Extra controls under the form (Withdraw, on a quote already sent). */
  footer?: ReactNode
}

/**
 * Send a quote: one screen, one green button that says what it sends (Ryan
 * 22 Dec 2026; it was five steps). The task is beside the form on laptops and
 * above it on phones.
 *
 * Send never sits there disabled: with something missing, each field says
 * what it needs and the first one takes the focus. A send that fails says why
 * above the button and keeps everything that was entered.
 */
export function TaskQuoteScreen({
  backToTask,
  sentPounds,
  footer,
}: TaskQuoteScreenProps) {
  const router = useRouter()
  const localize = useLocalizedHref()
  const {
    setQuoteAmountInput,
    quoteMessageInput,
    quoteSlots,
    onSubmitQuote,
    quoting,
    quoteError,
    quoteNeedsChecks,
    quoteSuccess,
  } = useTaskDetail()
  const t = useI11n(bag)
  const updating = sentPounds !== undefined

  const [poundsInput, setPoundsInput] = useState(sentPounds ?? '')
  // What it opened with: the empty form, or the quote as it was sent.
  const [opened] = useState<QuoteDraft>(() => ({
    price: sentPounds ?? '',
    message: quoteMessageInput,
    slots: quoteSlots,
  }))
  const [showErrors, setShowErrors] = useState(false)
  const priceRef = useRef<HTMLInputElement>(null)
  const timesRef = useRef<HTMLDivElement>(null)
  const messageRef = useRef<HTMLTextAreaElement>(null)

  const pounds = parsePoundsText(poundsInput)
  const discard = useDiscardChanges({
    changed:
      !quoteSuccess &&
      quoteDraftChanged(opened, {
        price: poundsInput,
        message: quoteMessageInput,
        slots: quoteSlots,
      }),
    exitHref: backToTask,
    copy: updating ? t.discard.edit : t.discard.new,
  })

  const changePounds = useCallback(
    (text: string) => {
      setPoundsInput(text)
      // The provider sends pence, and nothing while the text is no price.
      const next = parsePoundsText(text)
      setQuoteAmountInput(next === null ? '' : String(Math.round(next * 100)))
    },
    [setQuoteAmountInput],
  )

  const send = async () => {
    setShowErrors(true)
    if (pounds === null) {
      priceRef.current?.focus()
      return
    }
    if (
      quoteSlots.length === 0 ||
      validateTimeSlotDrafts(quoteSlots).some((problem) => problem != null)
    ) {
      focusMissingTime(timesRef.current)
      return
    }
    if (quoteMessageInput.trim().length > QUOTE_MESSAGE_MAX) {
      messageRef.current?.focus()
      return
    }
    if (await onSubmitQuote()) router.replace(localize(backToTask))
  }

  const sendLabel = updating
    ? t.submitUpdate
    : pounds === null
      ? t.submit
      : formatMessage(t.submitPrice, { price: formatPriceAmount(pounds) })

  return (
    <>
      <StepFlowLayout
        banner={<AppStatusBanners />}
        header={
          <StepFlowHeader
            title={updating ? t.editTitle : t.eyebrow}
            exitHref={backToTask}
            closeLabel={t.closeLabel}
            onExit={discard.onExit}
          />
        }
        mobileTop={<TaskQuoteTaskDetailPanel variant="band" />}
        stepper={<TaskQuoteTaskDetailPanel />}
        title={t.steps['quote.price'].title}
        actions={{
          showBack: false,
          backLabel: t.back,
          continueLabel: sendLabel,
          // Until the task's page is there: the quote is sent once.
          continueLoading: quoting || Boolean(quoteSuccess),
          isFinal: true,
          error: quoteError ? (
            <>
              {quoteError}
              {quoteNeedsChecks ? (
                <>
                  {' '}
                  <Link
                    href="/worker/setup?checks=1"
                    color="text.link"
                    fontWeight={500}
                  >
                    {t.review.checksLink}
                  </Link>
                </>
              ) : null}
            </>
          ) : null,
          onContinue: () => void send(),
        }}
      >
        <TaskQuoteStepContent
          poundsInput={poundsInput}
          onPoundsInputChange={changePounds}
          showErrors={showErrors}
          priceRef={priceRef}
          timesRef={timesRef}
          messageRef={messageRef}
        />
        {footer}
      </StepFlowLayout>
      {discard.dialog}
    </>
  )
}
