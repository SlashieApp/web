'use client'

import type { ReactNode } from 'react'

import { useI11n } from '@/i18n/useI11n'
import { useGoBack } from '@/utils/goBack'
import { PageLayout } from '@ui'

import bag from '../../i11n.json'
import { SettingsSections } from './SettingsSections'

/**
 * The settings home (FE-701): one top for Profile, Account and Plan & billing,
 * the brand wave with Back, "Settings" and a link to each section. The group's
 * layout draws it, so it stays where it is while the section under it changes.
 * Each section's page draws only its own body, a `PageLayoutBody`.
 */
export function DashboardPageLayout({ children }: { children: ReactNode }) {
  const t = useI11n(bag).page
  const onBack = useGoBack()

  return (
    <PageLayout
      width="wide"
      tone="wave"
      title={t.title}
      sections={<SettingsSections />}
      onBack={onBack}
      backAriaLabel={t.backAria}
    >
      {children}
    </PageLayout>
  )
}
