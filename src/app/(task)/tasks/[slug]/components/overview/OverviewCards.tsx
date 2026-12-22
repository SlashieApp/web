'use client'

import { Stack } from '@chakra-ui/react'

import { useTaskDetail } from '../../context/TaskDetailProvider'
import { showTaskDetailQuotesSection } from '../../helpers/taskDetailTabs'
import { TASK_DETAIL_VIEWS } from '../../views'
import { TaskAnalyticsTrigger } from '../analytics/AnalyticsCards'
import { staggerChildrenCss } from '../layout/Reveal'
import { TaskActivityTrigger } from '../layout/TaskActivityTrigger'
import { QuotesPanel } from '../quotes/QuotesPanel'
import { TaskSummary } from '../summary/TaskSummary'
import { TaskSectionRows } from '../ui/TaskSectionSheet'
import { TaskSuspensionNotice } from './TaskSuspensionNotice'

/**
 * Overview: a suspension notice when there is one (BE-108), the Task
 * summary (status, booking, budget, details and photos in one section,
 * FE-274), then quotes as a section. Phones also get the Analytics (owner)
 * and Activity rows (hairline rows), which open bottom sheets; web shows both open
 * in the rail.
 *
 * The owner's open task with a live quote leads with the quotes instead, right
 * under the title (FE-682, Ryan 22 Dec 2026): they are what the owner came
 * for (`lead` in the view's config).
 */
export function OverviewCards() {
  const { permissions, view } = useTaskDetail()
  const quotes = showTaskDetailQuotesSection(permissions) ? (
    <QuotesPanel />
  ) : null
  const quotesLead = TASK_DETAIL_VIEWS[view].lead === 'quotes'

  return (
    <Stack gap={5} minW={0} w="full" css={staggerChildrenCss}>
      <TaskSuspensionNotice />
      {quotesLead ? quotes : null}
      <TaskSummary />
      <TaskSectionRows>
        <TaskAnalyticsTrigger />
        <TaskActivityTrigger />
      </TaskSectionRows>
      {quotesLead ? null : quotes}
    </Stack>
  )
}
