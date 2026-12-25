'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { PublicProfileStatus } from '@/app/(presence)/profile/[userId]/components/ui/PublicProfileStatus'
import { loadError } from '@/app/(presence)/profile/[userId]/views/loadError'

/**
 * The retired worker page could not look the worker up (FE-744). The lookup
 * runs on the server, so Try again runs the route again.
 */
export function LegacyWorkerLoadError() {
  const router = useRouter()
  const [retrying, startTransition] = useTransition()

  return (
    <PublicProfileStatus
      config={loadError}
      retrying={retrying}
      onRetry={() => startTransition(() => router.refresh())}
    />
  )
}
