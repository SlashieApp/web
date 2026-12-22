'use client'

import { useMutation } from '@apollo/client/react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'

import { AppStatusBanners } from '@/app/(auth)/components/ui/AppStatusBanners'
import { taskServerError } from '@/app/(stepflow)/tasks/create/helpers/taskFieldError'
import { useDiscardChanges } from '@/app/(stepflow)/useDiscardChanges'
import {
  markTaskMoment,
  postedMomentStorage,
} from '@/app/(task)/helpers/postedMoment/postedMoment'
import CreateReview from '@/app/(task)/tasks/[slug]/graphql/CreateReview.gql'
import UpdateReview from '@/app/(task)/tasks/[slug]/graphql/UpdateReview.gql'
import taskBag from '@/app/(task)/tasks/[slug]/i11n.json'
import {
  type C2CReview,
  REVIEW_COMMENT_MAX,
} from '@/content/reviews/reviewModel'
import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { useI11n } from '@/i18n/useI11n'
import { EVENTS, capture } from '@/utils/analytics'
import { StepFlowHeader, StepFlowLayout } from '@ui'

import bag from '../i11n.json'
import { TaskReviewStep } from './ui/TaskReviewStep'

type ReviewMutation = {
  createReview?: { id: string } | null
  updateReview?: { id: string } | null
}

export type TaskReviewFormProps = {
  taskId: string
  orderId: string
  /** "How did Jordan do?" */
  heading: string
  /** The job, under the heading. */
  jobTitle: string
  /** Their review, while it can still be changed. */
  sent?: C2CReview | null
}

/**
 * Leave a review: stars, a comment for those who want one, and one button
 * (Ryan 22 Dec 2026). The button waits in grey until a star is picked. On
 * laptops it is one centred card; a failed send says so above the button, with
 * everything still in place.
 */
export function TaskReviewForm({
  taskId,
  orderId,
  heading,
  jobTitle,
  sent = null,
}: TaskReviewFormProps) {
  const router = useRouter()
  const localize = useLocalizedHref()
  const t = useI11n(bag)
  const serverErrors = useI11n(taskBag).serverErrors
  const taskHref = `/tasks/${taskId}`

  const [stars, setStars] = useState(sent?.stars ?? 0)
  const [comment, setComment] = useState(sent?.comment ?? '')
  const [showErrors, setShowErrors] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  // Posted: the button stays busy until the task's page opens.
  const [posted, setPosted] = useState(false)
  const starsRef = useRef<HTMLDivElement>(null)
  const commentRef = useRef<HTMLTextAreaElement>(null)
  const [createReview, creating] = useMutation<ReviewMutation>(CreateReview)
  const [updateReview, updating] = useMutation<ReviewMutation>(UpdateReview)

  const discard = useDiscardChanges({
    changed:
      !posted &&
      (stars !== (sent?.stars ?? 0) ||
        comment.trim() !== (sent?.comment ?? '').trim()),
    exitHref: taskHref,
    copy: sent ? t.discard.edit : t.discard.new,
  })

  const post = async () => {
    setShowErrors(true)
    if (stars === 0) {
      starsRef.current?.querySelector('input')?.focus()
      return
    }
    if (comment.trim().length > REVIEW_COMMENT_MAX) {
      commentRef.current?.focus()
      return
    }
    setFailure(null)
    const input = { stars, comment: comment.trim() || null }
    try {
      if (sent) {
        await updateReview({ variables: { id: sent.id, input } })
      } else {
        await createReview({ variables: { input: { orderId, ...input } } })
      }
    } catch (error: unknown) {
      capture(EVENTS.review_submit_fail, { order_id: orderId })
      setFailure(
        taskServerError(
          { ...serverErrors, ...t.errors },
          error,
          sent ? t.saveFailed : t.failed,
        ),
      )
      return
    }
    setPosted(true)
    capture(EVENTS.review_submit_success, {
      order_id: orderId,
      edited: Boolean(sent),
    })
    // The task's page says it: its status block plays the moment and reads
    // "Review sent" (a new review; Ryan 22 Nov) or "Review saved" (an edited
    // one), so there is no pop-up as well. Back from there does not reopen
    // the form (FE-367).
    markTaskMoment(
      postedMomentStorage(),
      taskId,
      sent ? 'reviewSaved' : 'reviewSent',
    )
    router.replace(localize(taskHref))
  }

  return (
    <>
      <StepFlowLayout
        banner={<AppStatusBanners />}
        header={
          <StepFlowHeader
            title={sent ? t.editTitle : t.title}
            exitHref={taskHref}
            closeLabel={t.closeLabel}
            onExit={discard.onExit}
          />
        }
        title={heading}
        description={jobTitle}
        actions={{
          showBack: false,
          isFinal: true,
          continueLabel: sent ? t.save : t.submit,
          continueLoading: creating.loading || updating.loading || posted,
          continueWaiting: stars === 0,
          error: failure,
          onContinue: () => void post(),
        }}
      >
        <TaskReviewStep
          stars={stars}
          comment={comment}
          onStarsChange={setStars}
          onCommentChange={setComment}
          editing={Boolean(sent)}
          showErrors={showErrors}
          starsRef={starsRef}
          commentRef={commentRef}
        />
      </StepFlowLayout>
      {discard.dialog}
    </>
  )
}
