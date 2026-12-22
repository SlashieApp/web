'use client'

import { useRouter } from 'next/navigation'
import { type MouseEvent, type ReactNode, useEffect, useState } from 'react'

import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { Modal } from '@ui'

export type DiscardChangesCopy = {
  title: string
  body: string
  keep: string
  discard: string
}

/**
 * A form asks before it throws away what was entered: Close opens the
 * question, and a reload or a closed tab gets the browser's own. Pass `onExit`
 * to the flow's header and render `dialog` beside the layout. With nothing
 * changed, Close simply leaves. The Expo app's `useDiscardChanges` asks the
 * same with the system's alert.
 */
export function useDiscardChanges({
  changed,
  exitHref,
  copy,
}: {
  changed: boolean
  exitHref: string
  copy: DiscardChangesCopy
}): {
  onExit: (event: MouseEvent<HTMLAnchorElement>) => void
  dialog: ReactNode
} {
  const router = useRouter()
  const localize = useLocalizedHref()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!changed) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  return {
    onExit: (event) => {
      if (!changed) return
      event.preventDefault()
      setOpen(true)
    },
    dialog: (
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={copy.title}
        // The one sentence is the description: 8 under the title, and what
        // the dialog is described by.
        description={copy.body}
        size="sm"
        cancelLabel={copy.keep}
        submitLabel={copy.discard}
        onSubmit={() => {
          setOpen(false)
          router.push(localize(exitHref))
        }}
      />
    ),
  }
}
