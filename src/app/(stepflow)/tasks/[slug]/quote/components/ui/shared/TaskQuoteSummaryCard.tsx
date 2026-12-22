'use client'

import { HStack, Stack, Text, chakra } from '@chakra-ui/react'
import { useState } from 'react'

import {
  taskBudgetBag,
  taskBudgetPrice,
} from '@/app/(task)/helpers/taskBudget/taskBudget'
import { useClientNow } from '@/app/(task)/tasks/[slug]/components/summary/facts/TaskFacts'
import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { taskDetailTimeChip } from '@/app/(task)/tasks/[slug]/helpers/taskDetailMetaTags'
import detailBag from '@/app/(task)/tasks/[slug]/i11n.json'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure, sdlFocusRing } from '@/theme/styles'
import { taskPublicLocationLabel } from '@/utils/taskLocationDisplay'
import { ImagePreview } from '@ui'

const PhotoButton = chakra('button')

/**
 * Which task a gate is about: its photo, what, when, where and the budget. A
 * quiet tile, not a second card inside the gate's own.
 */
export function TaskQuoteSummaryCard() {
  const { task } = useTaskDetail()
  const detail = useI11n(detailBag)
  const budgetCopy = useI11n(taskBudgetBag)
  const dateLocale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  const { now } = useClientNow()
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  if (!task) return null
  const title = task.title?.trim() || detail.fallbackTask
  // The tile shows the first photo; tapping it pages through all of them.
  const photos = (task.images ?? [])
    .map((src) => src?.trim())
    .filter((src): src is string => Boolean(src))
    .map((src, index) => ({
      src,
      alt: formatMessage(detail.details.photoAlt, { title, n: index + 1 }),
    }))
  const thumb = photos[0]
  const when = taskDetailTimeChip(task, detail.meta, now, dateLocale).label
  const where = taskPublicLocationLabel(task)
  const budget = taskBudgetPrice(task.budget, budgetCopy)

  return (
    <HStack
      align="center"
      gap={3}
      p={3}
      rounded="lg"
      bg="bg.subtle"
      // The gate centres its own title; these are lines beside a photo.
      textAlign="left"
    >
      {thumb ? (
        <PhotoButton
          type="button"
          onClick={() => setPreviewIndex(0)}
          boxSize="64px"
          rounded="md"
          overflow="hidden"
          flexShrink={0}
          cursor="zoom-in"
          _hover={{ opacity: 0.85 }}
          _focusVisible={sdlFocusRing}
        >
          <img
            src={thumb.src}
            alt={thumb.alt}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </PhotoButton>
      ) : null}
      <Stack gap={0.5} minW={0} fontSize="sm">
        <Text fontWeight={500} lineClamp={2} color="text.default">
          {title}
        </Text>
        <Text color="text.muted" lineClamp={2} suppressHydrationWarning>
          {[when, where].filter(Boolean).join(' · ')}
        </Text>
        <Text color="text.default" {...sdlFigure} fontWeight={500}>
          {[budget.amount, budget.unitLabel].filter(Boolean).join(' · ')}
        </Text>
      </Stack>
      <ImagePreview
        items={photos}
        index={previewIndex}
        onIndexChange={setPreviewIndex}
        onClose={() => setPreviewIndex(null)}
      />
    </HStack>
  )
}
