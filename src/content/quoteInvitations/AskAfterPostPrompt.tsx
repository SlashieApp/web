'use client'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { useDialogError } from '@/ui/Modal/useDialogError'
import { Modal } from '@ui'

import bag from './i11n.json'

export type AskAfterPostPromptProps = {
  open: boolean
  /** Close without sending: Not now, Escape, the scrim. */
  onSkip: () => void
  /** The worker's first name. */
  workerName: string
  /** Sends the invitation; true once it went through. */
  onAsk: () => Promise<boolean>
  asking?: boolean
}

/**
 * On the new task's page, after Post a task carried a worker (FE-507). It
 * asks; nothing is sent until "Ask {name}" is tapped.
 */
export function AskAfterPostPrompt({
  open,
  onSkip,
  workerName,
  onAsk,
  asking = false,
}: AskAfterPostPromptProps) {
  const t = useI11n(bag).prompt
  const failure = useDialogError(open)
  const vars = { name: workerName }
  // The page takes the prompt away: a reason they have read is not said again.
  const skip = () => {
    failure.clear()
    onSkip()
  }
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next && !asking) skip()
      }}
      title={formatMessage(t.title, vars)}
      description={formatMessage(t.description, vars)}
      cancelLabel={t.notNow}
      onCancel={skip}
      submitLabel={formatMessage(t.submit, vars)}
      submitLoading={asking}
      submitDisabled={asking}
      error={failure.error}
      onSubmit={() => void failure.run(onAsk)}
    />
  )
}
