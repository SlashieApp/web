import type { Metadata } from 'next'

import { Box } from '@chakra-ui/react'

import { TaskNotFoundCard } from '@/app/(task)/tasks/[slug]/components/ui/TaskNotFoundCard'
import { TaskDetailProvider } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { getTaskForTaskDetailPage } from '@/app/(task)/tasks/[slug]/helpers/getTaskForTaskDetailPage'
import { getRequestLocale } from '@/i18n/getRequestLocale'
import {
  formatMessage,
  loadPageI11n,
  metadataFromI11n,
} from '@/i18n/loadPageI11n'
import { absoluteUrlFromEnv } from '@/utils/absoluteUrl'
import { TaskQuoteFlow } from './components/TaskQuoteFlow'
import bag from './i11n.json'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const locale = await getRequestLocale()
  const { slug } = await params
  const copy = loadPageI11n(bag, locale)
  const { task } = await getTaskForTaskDetailPage(slug)
  const title = task
    ? formatMessage(copy.metadata.taskTitle, { title: task.title })
    : copy.metadata.title
  const description = task?.description?.trim()
    ? formatMessage(copy.metadata.taskDescription, { title: task.title })
    : copy.metadata.description
  const canonicalPath = `/tasks/${slug}/quote`
  const base = metadataFromI11n(copy.metadata, { locale, path: canonicalPath })

  return {
    ...base,
    title,
    description,
    openGraph: {
      ...base.openGraph,
      type: 'website',
      url: absoluteUrlFromEnv(canonicalPath),
      title,
      description,
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  }
}

export default async function TaskQuotePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const locale = await getRequestLocale()
  const copy = loadPageI11n(bag, locale)
  const { slug } = await params
  const { task, failed } = await getTaskForTaskDetailPage(slug)

  if (!task && !failed) {
    return (
      <TaskNotFoundCard
        fullPage
        heading={copy.notFoundTitle}
        description={copy.notFoundDescription}
        browseLabel={copy.notFoundBrowse}
      />
    )
  }

  // Without the server's task the page asks for it itself, and says so when that
  // fails too: "not found" is only for an answer that says so (FE-746).
  return (
    <TaskDetailProvider taskId={slug} {...(task ? { initialTask: task } : {})}>
      <Box minH="screen" display="flex" flexDirection="column">
        <TaskQuoteFlow />
      </Box>
    </TaskDetailProvider>
  )
}
