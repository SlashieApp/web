'use client'

import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'

import { useDialogError } from '../Modal/useDialogError'
import { FeedbackDialog } from './FeedbackDialog'
import type { FeedbackFormValues } from './feedbackFormSchema'

type FeedbackDialogContextValue = {
  open: () => void
}

const FeedbackDialogContext = createContext<FeedbackDialogContextValue | null>(
  null,
)

export function useFeedbackDialog(): FeedbackDialogContextValue | null {
  return useContext(FeedbackDialogContext)
}

/** Open the global product-feedback dialog. No-ops when no provider is mounted. */
export function useOpenFeedbackDialog(): () => void {
  const ctx = useFeedbackDialog()
  return ctx?.open ?? (() => undefined)
}

export type FeedbackDialogProviderProps = {
  children?: ReactNode
  onSubmit: (values: FeedbackFormValues) => Promise<boolean>
  submitting?: boolean
  defaultEmail?: string
  defaultName?: string
  emailLocked?: boolean
}

export function FeedbackDialogProvider({
  children,
  onSubmit,
  submitting,
  defaultEmail,
  defaultName,
  emailLocked,
}: FeedbackDialogProviderProps) {
  const [open, setOpen] = useState(false)
  // Held here: the dialog below is made afresh each time it opens or closes.
  const failure = useDialogError(open)

  const openDialog = useCallback(() => setOpen(true), [])

  const value = useMemo(() => ({ open: openDialog }), [openDialog])

  return (
    <FeedbackDialogContext.Provider value={value}>
      {children}
      <FeedbackDialog
        key={
          open ? `open:${defaultEmail ?? ''}:${defaultName ?? ''}` : 'closed'
        }
        open={open}
        onOpenChange={setOpen}
        onSubmit={(values) => failure.run(() => onSubmit(values))}
        submitting={submitting}
        submitError={failure.error}
        onInvalid={failure.clear}
        defaultEmail={defaultEmail}
        defaultName={defaultName}
        emailLocked={emailLocked}
      />
    </FeedbackDialogContext.Provider>
  )
}
