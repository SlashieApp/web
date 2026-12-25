'use client'

import { useMutation } from '@apollo/client/react'
import type { ResendVerificationEmailMutation } from '@codegen/schema'
import { useCallback, useState } from 'react'

import { isResendVerificationRateLimitedError } from '@/app/(auth)/helpers/emailVerification'
import ResendVerificationEmail from '@/app/(auth)/verify-email/graphql/ResendVerificationEmail.gql'
import { EVENTS, trackFlowFailed, trackFlowSucceeded } from '@/utils/analytics'

type ResendState = 'idle' | 'sending' | 'sent' | 'error'

/** Why a resend failed. Each place words it itself, in the reader's language. */
export type ResendFailure = 'tooSoon' | 'failed'

export function useResendVerificationEmail() {
  const [state, setState] = useState<ResendState>('idle')
  const [failure, setFailure] = useState<ResendFailure | null>(null)

  const [resendMutation] = useMutation<ResendVerificationEmailMutation>(
    ResendVerificationEmail,
  )

  const resend = useCallback(async () => {
    setState('sending')
    setFailure(null)
    try {
      const result = await resendMutation()
      if (!result.data?.resendVerificationEmail) {
        throw new Error('Could not send verification email.')
      }
      trackFlowSucceeded(EVENTS.email_resend_success)
      setState('sent')
      return true
    } catch (error: unknown) {
      trackFlowFailed(EVENTS.email_resend_fail, error, {
        flow: 'email_verify',
        action: 'resendVerificationEmail',
        operation: 'ResendVerificationEmail',
      })
      setState('error')
      setFailure(
        isResendVerificationRateLimitedError(error) ? 'tooSoon' : 'failed',
      )
      return false
    }
  }, [resendMutation])

  const reset = useCallback(() => {
    setState('idle')
    setFailure(null)
  }, [])

  return {
    resend,
    reset,
    state,
    failure,
    isSending: state === 'sending',
    isSent: state === 'sent',
  }
}
