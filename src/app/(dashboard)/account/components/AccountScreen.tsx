'use client'

import { LoginMethod } from '@codegen/schema'
import { Suspense } from 'react'

import { useAccountSuspended } from '@/app/(auth)/helpers/accountDisabled'
import { useUserStore } from '@/app/(auth)/store/user'
import { PageLayoutBody } from '@ui'

import { ACCOUNT_VIEWS, getAccountView } from '../views'
import { AccountContactCard } from './ui/AccountContactCard'
import { AccountNotificationsCard } from './ui/AccountNotificationsCard'
import { AccountSignInCard } from './ui/AccountSignInCard'
import { DeleteAccountSection } from './ui/DeleteAccountSection'

/**
 * Settings, Account (views/README.md): Contact, Sign-in and security,
 * Notifications and language, then Delete account, in one column. The view
 * decides what can change; the dashboard gate owns loading and errors.
 */
export function AccountScreen() {
  const me = useUserStore((s) => s.me)
  const suspended = useAccountSuspended(me)
  if (!me) return null

  const methods = me.enabledLoginMethods ?? []
  const config =
    ACCOUNT_VIEWS[
      getAccountView({
        suspended,
        hasPassword: methods.includes(LoginMethod.Password),
      })
    ]

  return (
    <PageLayoutBody>
      <AccountContactCard readOnly={!config.editable} />
      {/* Reads `?password=set` (back from a set-password re-auth). */}
      <Suspense fallback={null}>
        <AccountSignInCard
          email={me.email}
          methods={methods}
          googleLoginEmail={me.googleLoginEmail}
          appleLoginEmail={me.appleLoginEmail}
          passwordForm={config.passwordForm}
          editable={config.editable}
        />
      </Suspense>
      <AccountNotificationsCard editable={config.editable} />
      {config.showDelete ? (
        <Suspense fallback={null}>
          <DeleteAccountSection
            enabledLoginMethods={methods}
            deletionBlockers={me.deletionBlockers ?? []}
          />
        </Suspense>
      ) : null}
    </PageLayoutBody>
  )
}
