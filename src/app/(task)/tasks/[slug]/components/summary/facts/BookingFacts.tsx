'use client'

import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { LuCheck, LuCircle } from 'react-icons/lu'

import {
  paymentMethodsLine,
  taskPaymentBag,
} from '@/app/(task)/helpers/taskPayment/taskPayment'
import { type C2CReview, reviewCanEdit } from '@/content/reviews/reviewModel'
import { ReportControl } from '@/content/trust/ReportControl'
import { useLocale } from '@/i18n/LocaleProvider'
import { useI11n } from '@/i18n/useI11n'
import { formatDate } from '@/utils/dashboardHelpers'
import {
  type OrderTimelineStep,
  formatOrderAgreedPrice,
  orderTimelineSteps,
} from '@/utils/orderHelpers'
import { Avatar, Button, Link, RatingStars } from '@ui'

import { useTaskDetail } from '../../../context/TaskDetailProvider'
import { isOrderCompletedStatus } from '../../../helpers/taskDetailCompleted'
import { orderCounterpart } from '../../../helpers/taskDetailUtils'
import bag from '../../../i11n.json'
import { TASK_DETAIL_VIEWS } from '../../../views'
import { AmountRow } from './TaskFacts'

/**
 * Your worker / Your customer: name, phone, and email. The group's heading
 * says which; the avatar is the row's icon.
 */
export function OtherPartyFact() {
  const { task, myOrder, permissions } = useTaskDetail()
  const t = useI11n(bag)
  if (!task || !myOrder) return null
  const party = orderCounterpart(task, myOrder, permissions.isOwner, t)
  const contact = [party.phone, party.email].filter(Boolean).join(' · ')

  return (
    <HStack gap={3} align="flex-start" data-fact="otherParty">
      <Avatar size="xs" name={party.name} src={party.avatarUrl ?? undefined} />
      <Stack gap={0.5} minW={0}>
        <Text fontSize="sm" fontWeight={500} color="text.default">
          {party.name}
        </Text>
        {contact ? (
          <Text
            fontSize="sm"
            fontWeight={400}
            color="text.muted"
            overflowWrap="anywhere"
          >
            {contact}
          </Text>
        ) : null}
      </Stack>
    </HStack>
  )
}

/** Agreed total and payment method. */
export function AgreedPriceFact() {
  const { myOrder } = useTaskDetail()
  const t = useI11n(bag)
  const paymentCopy = useI11n(taskPaymentBag)
  if (!myOrder) return null
  // Every method the poster accepted when the booking was made (FE-599).
  const payment = paymentMethodsLine(myOrder.snapshot, paymentCopy)

  return (
    <Box data-fact="agreedPrice">
      <AmountRow
        label={t.order.agreedTotal}
        amount={formatOrderAgreedPrice(myOrder)}
        detail={payment ?? undefined}
        strong
      />
    </Box>
  )
}

/**
 * The booking record: quote accepted, booked, then completed or cancelled,
 * each with its date at the end of the row, in the reader's language (FE-675). Plain rows: the card's own line already
 * runs down the left (FE-638), so the record draws no rail of its own.
 */
function OrderRecordSteps({ steps }: { steps: OrderTimelineStep[] }) {
  const labels = useI11n(bag).order.steps
  const dateLocale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  return (
    <Stack as="ol" gap={2} m={0} p={0} listStyleType="none">
      {steps.map((step) => (
        <HStack
          as="li"
          key={step.key}
          gap={3}
          align="center"
          data-step={step.key}
          data-done={step.done ? '' : undefined}
        >
          <Box
            aria-hidden
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            flexShrink={0}
            w="20px"
            color={step.done ? 'text.default' : 'text.subtle'}
          >
            {step.done ? <LuCheck /> : <LuCircle />}
          </Box>
          <Text
            flex="1"
            minW={0}
            fontSize="sm"
            fontWeight={500}
            color={step.done ? 'text.default' : 'text.muted'}
          >
            {labels[step.key]}
          </Text>
          {step.at ? (
            <Text fontSize="sm" color="text.muted" flexShrink={0}>
              {formatDate(step.at, dateLocale)}
            </Text>
          ) : null}
        </HStack>
      ))}
    </Stack>
  )
}

/** The booking record, under the group's "Timeline" heading. */
export function RecordFact() {
  const { myOrder } = useTaskDetail()
  if (!myOrder) return null

  return (
    <Box data-fact="record">
      <OrderRecordSteps steps={orderTimelineSteps(myOrder)} />
    </Box>
  )
}

function ReviewBlock({
  label,
  review,
  action,
}: {
  label: string
  review: C2CReview
  action?: ReactNode
}) {
  const comment = review.comment?.trim()
  return (
    <Stack gap={2}>
      <HStack justify="space-between" gap={3} align="center">
        <Text fontSize="sm" fontWeight={500} color="text.default">
          {label}
        </Text>
        <RatingStars value={review.stars} label={label} size="sm" />
      </HStack>
      {comment ? (
        <Text fontSize="sm" color="text.muted" lineHeight="tall">
          {comment}
        </Text>
      ) : null}
      {action}
    </Stack>
  )
}

/**
 * The booking's reviews, once they are open (the invoice is paid or
 * disputed): yours (editable for 48 hours), then theirs once the API returns
 * it. Until the viewer has left one it says they can, with a Leave a review
 * button when the page's main button is something else (a disputed invoice
 * asks the worker for a corrected one first; a cancelled booking offers
 * Repost).
 */
export function ReviewsFact() {
  const {
    task,
    myOrder,
    view,
    orderReview,
    viewerHasSubmittedReview,
    permissions,
  } = useTaskDetail()
  const r = useI11n(bag).reviews
  if (!task || !myOrder) return null
  const { viewerReview, counterpartyReview } = orderReview
  const reviewHref = `/tasks/${task.id}/review?orderId=${encodeURIComponent(myOrder.id)}`
  const completed = isOrderCompletedStatus(myOrder.status)
  const offerReview =
    !viewerReview &&
    orderReview.canSubmit &&
    !permissions.isFrozen &&
    TASK_DETAIL_VIEWS[view].primaryAction !== 'review'

  return (
    <Stack gap={4} data-fact="reviews">
      {viewerReview ? (
        <ReviewBlock
          label={r.yours}
          review={viewerReview}
          action={
            // A frozen booking's review can't be edited (BE-108), though its
            // window may still be open.
            permissions.isFrozen ? null : reviewCanEdit(viewerReview) ? (
              <Button
                asChild
                size="sm"
                variant="secondary"
                alignSelf="flex-start"
              >
                <Link href={reviewHref} _hover={{ textDecoration: 'none' }}>
                  {r.edit}
                </Link>
              </Button>
            ) : (
              <Text fontSize="xs" color="text.muted">
                {r.locked}
              </Text>
            )
          }
        />
      ) : (
        <Stack gap={2}>
          <Text fontSize="sm" color="text.muted" lineHeight="tall">
            {completed ? r.empty : r.emptyOpen}
          </Text>
          {offerReview ? (
            <Button
              asChild
              size="sm"
              variant="secondary"
              alignSelf="flex-start"
            >
              <Link href={reviewHref} _hover={{ textDecoration: 'none' }}>
                {r.leave}
              </Link>
            </Button>
          ) : null}
        </Stack>
      )}
      {counterpartyReview ? (
        <ReviewBlock
          label={r.theirs}
          review={counterpartyReview}
          action={
            <ReportControl
              kind="review"
              targetId={counterpartyReview.id}
              targetTitle={r.theirs}
              variant="button"
            />
          }
        />
      ) : viewerHasSubmittedReview ? (
        <Text fontSize="sm" color="text.muted" lineHeight="tall">
          {r.waiting}
        </Text>
      ) : null}
    </Stack>
  )
}
