'use client'

import { useParams } from 'next/navigation'

import { useAskAiView } from '@/content/askAi/useAskAiView'

import { MessagesScreen } from './MessagesScreen'

/**
 * The Messages screen for `/messages` and `/messages/[threadId]`, rendered by
 * the route's layout (FE-621). A layout stays mounted as the thread in the URL
 * changes, where each page would remount the whole screen: the inbox would
 * reload and nothing could move between two threads. The open thread is read
 * from the URL here; the pages themselves render nothing.
 */
export function MessagesRoute() {
  // Asked with the inbox, so that a conversation opens with the Ask AI row in
  // its place and nothing moves when the answer comes (FE-769).
  useAskAiView()
  const params = useParams<{ threadId?: string }>()
  return <MessagesScreen threadId={params.threadId ?? null} />
}
