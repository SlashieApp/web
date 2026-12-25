'use client'

import { useMutation, useQuery } from '@apollo/client/react'
import { Box, HStack, Text } from '@chakra-ui/react'
import { useCallback, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import RegisterWebPushSubscription from '@/app/(dashboard)/account/graphql/RegisterWebPushSubscription.graphql'
import UnregisterWebPushSubscription from '@/app/(dashboard)/account/graphql/UnregisterWebPushSubscription.graphql'
import WebPushVapidPublicKey from '@/app/(dashboard)/account/graphql/WebPushVapidPublicKey.graphql'
import {
  pushSubscriptionKeys,
  readWebPushSubscription,
  subscribeWebPush,
  unsubscribeWebPush,
  webPushSupported,
} from '@/content/notifications/webPush'
import { useI11n } from '@/i18n/useI11n'
import { sdlFocusRing } from '@/theme/styles'
import { isGraphQLSchemaMismatch } from '@/utils/graphqlSchemaMismatch'
import { Button } from '@ui'

import { SettingToggle } from '../../components/ui/SettingToggle'
import bag from '../i11n.json'

type VapidQuery = {
  webPushVapidPublicKey?: string | null
}

/**
 * Permission is requested only from this toggle. The call starts synchronously
 * in the click handler so the browser still treats it as a user gesture.
 */
export function WebPushControl({
  disabled = false,
}: {
  /** Off while suspended: the API refuses changes. */
  disabled?: boolean
}) {
  const t = useI11n(bag)
  const [checked, setChecked] = useState(false)
  const [known, setKnown] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  /** Presses of Try again that failed: each one is read out. */
  const [failures, setFailures] = useState(0)
  const rowRef = useRef<HTMLDivElement | null>(null)
  const vapid = useQuery<VapidQuery>(WebPushVapidPublicKey, {
    errorPolicy: 'all',
    fetchPolicy: 'cache-first',
  })
  const [register] = useMutation(RegisterWebPushSubscription)
  const [unregister] = useMutation(UnregisterWebPushSubscription)

  const onMount = useCallback(
    (node: HTMLDivElement | null) => {
      rowRef.current = node
      if (!node || known) return
      if (!webPushSupported() || Notification.permission !== 'granted') {
        setKnown(true)
        return
      }
      void readWebPushSubscription().then((subscription) => {
        setChecked(Boolean(subscription))
        setKnown(true)
      })
    },
    [known],
  )

  const publicKey = vapid.data?.webPushVapidPublicKey?.trim() || null
  // The request failed, so it can be asked again: not so for an older API. A
  // new try has no error yet, so `retrying` keeps the line as it is meanwhile.
  const failed =
    retrying ||
    (!publicKey &&
      Boolean(vapid.error) &&
      !isGraphQLSchemaMismatch(vapid.error))
  const unavailable = !webPushSupported()
    ? t.webPushUnsupported
    : failed ||
        (!vapid.loading && (!publicKey || isGraphQLSchemaMismatch(vapid.error)))
      ? t.webPushUnavailable
      : undefined
  // Suspended, the switch stays off whatever the answer: nothing to try.
  const canRetry = failed && webPushSupported() && !disabled

  const retry = async () => {
    setRetrying(true)
    // Errors come with the answer; a request cut off (log out) rejects.
    const failedAgain = await vapid.refetch().then(
      ({ error }) => Boolean(error),
      () => true,
    )
    // On the page before the focus is looked at: Try again may be gone.
    flushSync(() => {
      setRetrying(false)
      if (failedAgain) setFailures((count) => count + 1)
    })
    if (document.activeElement !== document.body) return
    const input = rowRef.current?.querySelector('input')
    const next = input && !input.disabled ? input : rowRef.current
    next?.focus({ preventScroll: true })
  }

  const onChange = (next: boolean) => {
    if (pending || unavailable) return
    setError(null)
    if (!next) {
      setPending(true)
      flushSync(() => setChecked(false))
      void (async () => {
        try {
          const endpoint = await unsubscribeWebPush()
          if (endpoint) {
            await unregister({ variables: { endpoint } })
          }
        } catch {
          setChecked(true)
          setError(t.webPushError)
        } finally {
          setPending(false)
        }
      })()
      return
    }
    if (!publicKey || typeof Notification === 'undefined') return
    const permissionPromise = Notification.requestPermission()
    // Optimistic, then reverted on refusal. flushSync renders the optimistic
    // value first: batched with a quick revert it would be no change at all,
    // and the switch's checkbox would keep the browser's toggled state.
    flushSync(() => setChecked(true))
    setPending(true)
    void (async () => {
      try {
        const permission = await permissionPromise
        const subscription = await subscribeWebPush(publicKey, permission)
        const keys = subscription ? pushSubscriptionKeys(subscription) : null
        if (!keys) {
          setChecked(false)
          setError(permission === 'denied' ? t.webPushDenied : t.webPushError)
          return
        }
        await register({ variables: keys })
        setChecked(true)
      } catch {
        setChecked(false)
        setError(t.webPushError)
      } finally {
        setPending(false)
      }
    })()
  }

  const line = unavailable ?? error ?? t.webPushDescription

  return (
    // Takes the focus if Try again goes and the switch still can't be used.
    <Box
      ref={onMount}
      tabIndex={-1}
      borderRadius="md"
      _focusVisible={sdlFocusRing}
    >
      <SettingToggle
        label={t.webPush}
        description={
          canRetry ? (
            <HStack columnGap={2} rowGap={1} flexWrap="wrap">
              {/* A new node after a failed try, so the same words are read. */}
              <Text
                as="span"
                key={failures}
                role={failures ? 'alert' : undefined}
              >
                {line}
              </Text>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={retrying}
                onClick={() => void retry()}
              >
                {t.webPushRetry}
              </Button>
            </HStack>
          ) : (
            line
          )
        }
        checked={checked}
        disabled={
          disabled || pending || vapid.loading || !known || Boolean(unavailable)
        }
        onChange={onChange}
      />
    </Box>
  )
}
