'use client'

import { Box, Text } from '@chakra-ui/react'
import type { RefObject } from 'react'

import { REVIEW_COMMENT_MAX } from '@/content/reviews/reviewModel'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { StarRatingInput } from '@/ui/FeedbackDialog/StarRatingInput'
import { Reveal } from '@/ui/Reveal'
import { CountedTextarea, FormField, FormStack } from '@ui'

import bag from '../../i11n.json'
import { ReviewVisibilityNote } from './ReviewVisibilityNote'

export type ReviewStars = keyof (typeof bag)['en']['stars']['words']

export type TaskReviewStepProps = {
  /** 0 until a star is picked. */
  stars: number
  comment: string
  onStarsChange: (stars: number) => void
  onCommentChange: (comment: string) => void
  /** It has been posted before and is being changed. */
  editing?: boolean
  /** The button was pressed: the stars say what they still need. */
  showErrors?: boolean
  /** Where the focus goes when the button finds something missing. */
  starsRef?: RefObject<HTMLDivElement | null>
  commentRef?: RefObject<HTMLTextAreaElement | null>
}

/**
 * A review on one screen (Ryan 22 Dec 2026): five large stars, and once one is
 * picked, room for a comment and who will see it. The page's heading asks the
 * question, so the stars carry no label of their own.
 *
 * Form spacing (FE-481): the stars, the comment and the notes are field groups,
 * 20 apart; the line under the stars is 4 below them.
 */
export function TaskReviewStep({
  stars,
  comment,
  onStarsChange,
  onCommentChange,
  editing = false,
  showErrors = false,
  starsRef,
  commentRef,
}: TaskReviewStepProps) {
  const t = useI11n(bag)
  const word = t.stars.words[String(stars) as ReviewStars]
  const tooLong = comment.trim().length > REVIEW_COMMENT_MAX

  return (
    // One child: the notes slide open, and their gap with them.
    <Box>
      {/* No wider than a phone, so the five stars stay together. */}
      <Box ref={starsRef} maxW="24rem">
        <FormField
          label={t.stars.label}
          labelHidden
          helperText={
            word
              ? formatMessage(editing ? t.stars.nextEditing : t.stars.next, {
                  word,
                })
              : t.stars.hint
          }
          errorText={showErrors && !word ? t.stars.required : undefined}
        >
          <StarRatingInput
            aria-label={t.stars.label}
            size="lg"
            value={stars || undefined}
            onChange={onStarsChange}
          />
        </FormField>
      </Box>
      <Reveal open={stars > 0} spaceAbove="form.fieldGap">
        <FormStack>
          <FormField
            label={t.comment.label}
            errorText={
              tooLong
                ? formatMessage(t.comment.tooLong, { max: REVIEW_COMMENT_MAX })
                : undefined
            }
          >
            <CountedTextarea
              ref={commentRef}
              rows={4}
              value={comment}
              maxLength={REVIEW_COMMENT_MAX}
              placeholder={t.comment.placeholder}
              onChange={onCommentChange}
            />
          </FormField>
          <ReviewVisibilityNote />
          <Text fontSize="xs" color="text.muted">
            {t.disclaimer}
          </Text>
        </FormStack>
      </Reveal>
    </Box>
  )
}
