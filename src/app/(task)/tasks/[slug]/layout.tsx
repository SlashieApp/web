import type { Metadata } from 'next'

import { getRequestLocale } from '@/i18n/getRequestLocale'
import {
  formatMessage,
  loadPageI11n,
  metadataFromI11n,
} from '@/i18n/loadPageI11n'
import { richTextToPlain } from '@/ui/RichText'
import { absoluteUrlFromEnv } from '@/utils/absoluteUrl'
import { getTaskForTaskDetailPage } from './helpers/getTaskForTaskDetailPage'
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
    ? formatMessage(copy.metadataTitleSuffix, { title: task.title })
    : copy.metadata.title
  const rawDescription = richTextToPlain(task?.description ?? '')
  const description = rawDescription
    ? rawDescription.length > 160
      ? `${rawDescription.slice(0, 157)}…`
      : rawDescription
    : copy.metadata.description
  const firstImage = task?.images?.[0]
  const ogImageUrl = firstImage ? absoluteUrlFromEnv(firstImage) : undefined
  const canonicalPath = `/tasks/${slug}`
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
      images: ogImageUrl ? [{ url: ogImageUrl }] : base.openGraph?.images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ogImageUrl ? [ogImageUrl] : base.twitter?.images,
    },
  }
}

export default function TaskDetailLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
