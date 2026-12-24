'use client'

import { ApolloProvider } from '@apollo/client/react'
import { MotionConfig } from 'motion/react'
import { type ReactNode, useEffect } from 'react'

import { AccountRestoreGate } from '@/app/(auth)/components/ui/AccountRestoreGate'
import { MessagesProvider } from '@/app/(messages)/messages/context/MessagesProvider'
import { FeedbackProvider } from '@/content/feedback/FeedbackProvider'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { AnalyticsErrorBoundary } from '@/utils/analytics'
import { apolloClient } from '@/utils/apolloClient'
import { AppToastHost } from '@/utils/appToast'
import { clearRetiredStorage } from '@/utils/retiredStorage'

import { CookieConsentBanner } from './CookieConsentBanner'
import { KeyboardWatcher } from './KeyboardWatcher'
import { PostHogProvider } from './PostHogProvider'
import { ThemeProvider } from './ThemeProvider'

export function Providers({ children }: { children: ReactNode }) {
  // Once per visit: drop storage Slashie no longer keeps (FE-669; FE-670 removes this).
  useEffect(() => {
    clearRetiredStorage()
  }, [])

  return (
    <ApolloProvider client={apolloClient}>
      <ThemeProvider>
        <PostHogProvider>
          <LocaleProvider>
            <MessagesProvider>
              <FeedbackProvider>
                <AnalyticsErrorBoundary>
                  {/* Honour the OS reduced-motion setting in every motion component. */}
                  <MotionConfig reducedMotion="user">
                    <AppToastHost />
                    <AccountRestoreGate>{children}</AccountRestoreGate>
                    <CookieConsentBanner />
                    <KeyboardWatcher />
                  </MotionConfig>
                </AnalyticsErrorBoundary>
              </FeedbackProvider>
            </MessagesProvider>
          </LocaleProvider>
        </PostHogProvider>
      </ThemeProvider>
    </ApolloProvider>
  )
}
