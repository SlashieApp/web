'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { showAppToast } from '@/utils/appToast'

/** Why an action failed, and what to do about it where that is its own line. */
type Reason = { title: string; description?: string }

/** Takes the reason an action failed, or answers false when it can't show it. */
type ShowError = (reason: Reason) => boolean

/** The dialog whose action is starting right now (`run`). */
let starting: ShowError | null = null

const popUp = (reason: Reason) => showAppToast({ ...reason, type: 'error' })

/**
 * For an action that can fail: call it before the first `await`, and hand the
 * reason to what it returns. A dialog that started the action says it above its
 * buttons. Otherwise, and once that dialog has closed, it is a pop-up: never
 * silent, never said twice.
 */
export function errorSayer() {
  const dialog = starting
  return (title: string, description?: string) => {
    const reason = { title, description }
    if (!dialog?.(reason)) popUp(reason)
  }
}

/**
 * Why a dialog's action failed, for its `Modal`'s `error` (or a form's own line
 * by its Save button). Start the action with `run`, which also clears the last
 * reason; the reason starts empty each time the dialog opens. `clear` is for a
 * press that starts nothing: a form whose own check found a wrong field.
 *
 * A dialog taken off the page while it shows one (its data was refreshed) hands
 * it to a pop-up as it goes. Turn that off (`popUpIfRemoved`) where being taken
 * off the page is how the person closes it.
 */
export function useDialogError(
  open: boolean,
  { popUpIfRemoved = true }: { popUpIfRemoved?: boolean } = {},
) {
  const [reason, setReason] = useState<Reason | null>(null)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setReason(null)
  }

  // Refs: the answer may come long after the press that asked.
  const isOpen = useRef(open)
  const onScreen = useRef<Reason | null>(null)

  useEffect(() => {
    isOpen.current = open
    if (!open) onScreen.current = null
  }, [open])

  useEffect(
    () => () => {
      isOpen.current = false
      if (popUpIfRemoved && onScreen.current) popUp(onScreen.current)
    },
    [popUpIfRemoved],
  )

  const clear = useCallback(() => {
    onScreen.current = null
    setReason(null)
  }, [])

  const run = useCallback(
    <T,>(action: () => T): T => {
      clear()
      starting = (next) => {
        if (!isOpen.current) return false
        onScreen.current = next
        setReason(next)
        return true
      }
      try {
        return action()
      } finally {
        starting = null
      }
    },
    [clear],
  )

  // One block beside the error's dot, the two on their own lines.
  const error = reason?.description ? (
    <span>
      {reason.title}
      <br />
      {reason.description}
    </span>
  ) : (
    (reason?.title ?? null)
  )

  return { error, run, clear }
}
