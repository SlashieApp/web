'use client'

import { Box, Heading, Stack, Text } from '@chakra-ui/react'

import { TaskDescriptionText } from '@/app/(task)/tasks/[slug]/components/summary/facts/TaskDescriptionText'
import { useClientNow } from '@/app/(task)/tasks/[slug]/components/summary/facts/TaskFacts'
import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { taskDetailTimeChip } from '@/app/(task)/tasks/[slug]/helpers/taskDetailMetaTags'
import detailBag from '@/app/(task)/tasks/[slug]/i11n.json'
import { useLocale } from '@/i18n/LocaleProvider'
import { useI11n } from '@/i18n/useI11n'
import { taskPublicLocationLabel } from '@/utils/taskLocationDisplay'

import bag from '../../../i11n.json'

type TaskQuoteTaskDetailPanelProps = {
  /** `rail` beside the form on laptops, `band` above it on phones. */
  variant?: 'rail' | 'band'
}

/**
 * The task the quote is for, in view while the price is worked out: what,
 * when, where, and the description behind Show more. Plain words with no card
 * of their own, so the form is the one thing that stands out. Close is the way
 * back to the task (it asks first when something was entered).
 */
export function TaskQuoteTaskDetailPanel({
  variant = 'rail',
}: TaskQuoteTaskDetailPanelProps) {
  const { task } = useTaskDetail()
  const t = useI11n(bag)
  const detail = useI11n(detailBag)
  const dateLocale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  const { now } = useClientNow()
  if (!task) return null

  const band = variant === 'band'
  const when = taskDetailTimeChip(task, detail.meta, now, dateLocale).label
  const where = taskPublicLocationLabel(task)
  const description = task.description?.trim()

  const content = (
    <Stack gap={band ? 2 : 3}>
      <Stack gap={1}>
        <Heading as="h2" textStyle="heading-sm" color="text.default">
          {task.title?.trim() || detail.fallbackTask}
        </Heading>
        <Text fontSize="sm" color="text.muted" suppressHydrationWarning>
          {[when, where].filter(Boolean).join(' · ')}
        </Text>
        {where ? (
          <Text fontSize="xs" color="text.subtle">
            {t.locationNote}
          </Text>
        ) : null}
      </Stack>
      {description ? (
        <TaskDescriptionText
          text={description}
          lines={band ? 2 : 10}
          size="sm"
        />
      ) : (
        <Text fontSize="sm" color="text.muted">
          {t.noDescription}
        </Text>
      )}
    </Stack>
  )

  if (!band) {
    return (
      <Box as="section" aria-label={t.taskPanel.about}>
        {content}
      </Box>
    )
  }

  return (
    <Box
      as="section"
      aria-label={t.taskPanel.about}
      bg="bg.surface"
      borderBottomWidth="1px"
      borderColor="border.default"
      px={{ base: 4, md: 6 }}
      py={4}
      flexShrink={0}
    >
      {content}
    </Box>
  )
}
