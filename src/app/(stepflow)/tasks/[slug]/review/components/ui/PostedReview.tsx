'use client'

import { Stack, Text } from '@chakra-ui/react'

import type { C2CReview } from '@/content/reviews/reviewModel'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { RatingStars } from '@ui'

import bag from '../../i11n.json'

/** A review that can't be changed any more: its stars, words and date. */
export function PostedReview({ review }: { review: C2CReview }) {
  const t = useI11n(bag)
  const dateLocale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  const comment = review.comment?.trim()
  const posted = review.createdAt ? new Date(review.createdAt) : null
  return (
    <Stack
      gap={3}
      p={4}
      rounded="xl"
      bg="bg.subtle"
      // The card centres its own title; this is something they wrote.
      textAlign="left"
    >
      <RatingStars value={review.stars} label={t.stars.label} size="lg" />
      <Text
        fontSize="sm"
        lineHeight="tall"
        color={comment ? 'text.default' : 'text.muted'}
        whiteSpace="pre-line"
        overflowWrap="anywhere"
      >
        {comment || t.locked.noComment}
      </Text>
      {posted && !Number.isNaN(posted.getTime()) ? (
        <Text fontSize="xs" color="text.muted" suppressHydrationWarning>
          {formatMessage(t.locked.posted, {
            date: posted.toLocaleDateString(dateLocale, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            }),
          })}
        </Text>
      ) : null}
    </Stack>
  )
}
