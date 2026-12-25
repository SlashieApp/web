'use client'

import { Box, Text } from '@chakra-ui/react'
import { type RefObject, useCallback, useRef, useState } from 'react'
import { LuPlus } from 'react-icons/lu'

import {
  hasTaskBudget,
  taskBudgetBag,
  taskBudgetPhrase,
} from '@/app/(task)/helpers/taskBudget/taskBudget'
import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { REVEAL_MS, Reveal } from '@/ui/Reveal'
import { parsePoundsText } from '@/utils/poundsInput'
import {
  AmountStepper,
  Button,
  CountedTextarea,
  FormField,
  FormSection,
  FormStack,
  Link,
  TimeSlotPicker,
} from '@ui'

import {
  fixedTaskBudget,
  quoteBudgetLine,
} from '../../../helpers/quoteBudgetLine'
import { QUOTE_MESSAGE_MAX } from '../../../helpers/quoteDraft'
import bag from '../../../i11n.json'
import { TaskQuoteVisibilityCallout } from '../shared/TaskQuoteVisibilityCallout'

type TaskQuoteStepContentProps = {
  /** The price as typed. */
  poundsInput: string
  onPoundsInputChange: (value: string) => void
  /** Send was pressed: each field says what it still needs. */
  showErrors?: boolean
  /** Where the focus goes when Send finds something missing. */
  priceRef?: RefObject<HTMLInputElement | null>
  timesRef?: RefObject<HTMLDivElement | null>
  messageRef?: RefObject<HTMLTextAreaElement | null>
}

/**
 * Everything a quote is made of, on one screen (Ryan 22 Dec 2026): the price,
 * the times, and a message for those who want one. The page's heading is "Your
 * price", so the figure under it carries no second label.
 *
 * Form spacing (FE-481): the price, the times and the rest are sections, 32
 * apart; inside one, fields, notes and the terms line are `fieldGap` (20)
 * apart, and a field's helper and error sit 4 under its control.
 */
export function TaskQuoteStepContent({
  poundsInput,
  onPoundsInputChange,
  showErrors = false,
  priceRef,
  timesRef,
  messageRef,
}: TaskQuoteStepContentProps) {
  const {
    task,
    quoteMessageInput,
    quoteSlots,
    setQuoteMessageInput,
    setQuoteSlots,
  } = useTaskDetail()
  const t = useI11n(bag)
  const budgetCopy = useI11n(taskBudgetBag)
  const [messageAdded, setMessageAdded] = useState(false)
  const focusMessage = useRef(false)

  // The field that just slid open takes the focus. Once it is at its full
  // height, it is brought clear of the button bar.
  const messageField = useCallback(
    (node: HTMLTextAreaElement | null) => {
      if (messageRef) messageRef.current = node
      if (!node || !focusMessage.current) return
      focusMessage.current = false
      node.focus({ preventScroll: true })
      window.setTimeout(
        () => node.scrollIntoView({ block: 'nearest' }),
        REVEAL_MS + 50,
      )
    },
    [messageRef],
  )

  if (!task) return null

  const pounds = parsePoundsText(poundsInput)
  // "£35 under their £120 budget" once there is a price to compare. Before
  // that, and for a budget by the hour or an open one, what the budget is.
  const priceHelper =
    quoteBudgetLine(pounds, task.budget, t.price) ??
    (hasTaskBudget(task.budget)
      ? formatMessage(t.price.helperWithBudget, {
          budget: taskBudgetPhrase(task.budget, budgetCopy),
        })
      : t.price.helperOpenBudget)
  // A message already written (the quote being updated) is simply there.
  const showMessage = messageAdded || quoteMessageInput !== ''
  const messageTooLong = quoteMessageInput.trim().length > QUOTE_MESSAGE_MAX
  const [termsBefore, termsAfter = ''] = t.review.terms.split('{terms}')

  return (
    <FormStack gap="section">
      {/* Wide enough for the figure and its two buttons, and no wider: they
          stay together, under the heading. */}
      <Box w="full" maxW="420px">
        <FormField
          label={t.steps['quote.price'].title}
          labelHidden
          helperText={priceHelper}
          helperTextProps={{ textWrap: 'balance' }}
          errorText={
            showErrors && pounds === null ? t.price.invalid : undefined
          }
          messagesCentred
        >
          <AmountStepper
            ref={priceRef}
            value={poundsInput}
            onChange={onPoundsInputChange}
            startAt={fixedTaskBudget(task.budget)}
          />
        </FormField>
      </Box>

      <FormSection
        title={t.steps['quote.availability'].title}
        description={t.steps['quote.availability'].description}
      >
        <Box ref={timesRef}>
          <TimeSlotPicker
            value={quoteSlots}
            onChange={setQuoteSlots}
            showErrors={showErrors}
          />
        </Box>
      </FormSection>

      <FormStack>
        {showMessage ? null : (
          <Button
            type="button"
            variant="secondary"
            alignSelf="flex-start"
            onClick={() => {
              focusMessage.current = true
              setMessageAdded(true)
            }}
          >
            <LuPlus aria-hidden />
            {t.message.add}
          </Button>
        )}
        <Reveal open={showMessage}>
          <FormField
            label={t.message.label}
            // FE-370: anyone can read a live quote. A warning, not a block.
            helperText={t.message.privacy}
            errorText={
              messageTooLong
                ? formatMessage(t.message.tooLong, { max: QUOTE_MESSAGE_MAX })
                : undefined
            }
          >
            <CountedTextarea
              ref={messageField}
              rows={4}
              maxLength={QUOTE_MESSAGE_MAX}
              value={quoteMessageInput}
              onChange={(next) => {
                // Cleared again, the field stays open under their hands.
                setMessageAdded(true)
                setQuoteMessageInput(next)
              }}
              placeholder={t.message.placeholder}
            />
          </FormField>
        </Reveal>
        <TaskQuoteVisibilityCallout />
        <Text fontSize="xs" color="text.muted">
          {termsBefore}
          <Link href="/terms" color="text.link" fontWeight={500}>
            {t.review.termsLink}
          </Link>
          {termsAfter}
        </Text>
      </FormStack>
    </FormStack>
  )
}
