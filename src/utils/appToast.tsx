'use client'

import {
  Toaster as ChakraToaster,
  Portal,
  createToaster,
} from '@chakra-ui/react'

import { useI11n } from '@/i18n/useI11n'
import { Toast } from '@/ui/Toast'
import bag from '@/ui/Toast/i11n.json'
import { getAccountDisabledFlag } from '@/utils/accountDisabledState'

export const appToaster = createToaster({
  placement: 'top-end',
  pauseOnPageIdle: true,
  overlap: true,
  gap: 12,
})

export type AppToastOptions = {
  title: string
  description?: string
  type?: 'success' | 'error' | 'info' | 'warning' | 'loading'
  /** In ms. `Number.POSITIVE_INFINITY` keeps the pop-up until it is closed. */
  duration?: number
  /** One button in the pop-up. Pressing it runs `onClick` and closes it. */
  action?: { label: string; onClick: () => void }
}

/** More than this on screen at once is a wall nobody reads. */
const MAX_SHOWN = 3

/**
 * How long a pop-up stays. A success is a glance: 5s. A warning or an error has
 * to be read, and a touch screen has no hover to hold it: 8s, which is enough
 * for 80 characters, and 60ms for each one more (about 16 a second).
 */
export function toastDuration(
  type: NonNullable<AppToastOptions['type']>,
  length: number,
) {
  if (type !== 'warning' && type !== 'error') return 5000
  return 8000 + Math.max(0, length - 80) * 60
}

/** The pop-up each message was last shown in, so a repeat can replace it. */
const lastShown = new Map<string, string>()

export function showAppToast({
  title,
  description,
  type = 'success',
  duration = toastDuration(type, title.length + (description?.length ?? 0)),
  action,
}: AppToastOptions) {
  if (type === 'error' && getAccountDisabledFlag()) {
    return
  }

  // The same message again takes the old one's place with its full time. A
  // new pop-up, not an update: an update leaves the old clock running.
  const key = JSON.stringify([type, title, description])
  const previous = lastShown.get(key)
  if (previous && appToaster.isVisible(previous)) appToaster.remove(previous)

  // Newest first. The oldest that would have left by itself makes room.
  const shown = appToaster.getVisibleToasts()
  if (shown.length >= MAX_SHOWN) {
    const timed = shown.filter((t) => t.duration !== Number.POSITIVE_INFINITY)
    appToaster.remove((timed.at(-1) ?? shown.at(-1))?.id)
  }

  lastShown.set(
    key,
    appToaster.create({
      title,
      description,
      type,
      duration,
      action,
      closable: true,
    }),
  )
}

export function AppToastHost() {
  const t = useI11n(bag)

  return (
    <Portal>
      <ChakraToaster
        toaster={appToaster}
        insetInline={{ mdDown: '4' }}
        // Its own name is English on every page, with the place on the screen
        // and the shortcut read out as part of it.
        aria-label={t.region}
        aria-keyshortcuts="Alt+T"
      >
        {(toast) => <Toast toast={toast} />}
      </ChakraToaster>
    </Portal>
  )
}
