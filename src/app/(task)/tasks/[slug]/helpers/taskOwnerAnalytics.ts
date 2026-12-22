import { TaskStatus } from '@codegen/schema'

import { isAcceptedQuoteStatus } from '@/utils/taskJobSchedule'

import {
  type OwnerInterestLevel,
  type TaskDetailRecord,
  averageHoursToQuotes,
  ownerInterestLevel,
} from './taskDetailUtils'

export type TaskOwnerAnalytics = {
  views: number | null
  quoteCount: number
  acceptedCount: number
  /**
   * Only while the task takes quotes. Its line tells the poster what to do
   * next ("Compare and accept one"), which is wrong once they have booked,
   * finished or cancelled, and while the task is suspended (FE-675).
   */
  interest: OwnerInterestLevel | null
  averageHoursToQuote: number | null
}

export function taskOwnerAnalytics(task: TaskDetailRecord): TaskOwnerAnalytics {
  const quoteCount = task.quotes.length
  return {
    views: task.views ?? null,
    quoteCount,
    acceptedCount: task.quotes.filter((quote) =>
      isAcceptedQuoteStatus(quote.status),
    ).length,
    interest:
      task.status === TaskStatus.Open && !task.suspension
        ? ownerInterestLevel(quoteCount)
        : null,
    averageHoursToQuote: averageHoursToQuotes(task),
  }
}
