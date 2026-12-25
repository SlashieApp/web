'use client'

import { Box } from '@chakra-ui/react'
import { usePathname } from 'next/navigation'
import { type ReactNode, useState } from 'react'

import { stripLocalePrefix } from '@/i18n/navigation'
import { useI11n } from '@/i18n/useI11n'
import { sdlMotion } from '@/theme/styles'
import { useGoBack } from '@/utils/goBack'
import { PageLayout } from '@ui'

import bag from '../../i11n.json'
import { SettingsSections } from './SettingsSections'

/**
 * A section's body swapping under the header, which stays: it fades in with an
 * 8px rise. Reduced motion: the fade only.
 */
const bodySwapCss = {
  animation: `thread-body-in ${sdlMotion.duration.moderate} ${sdlMotion.easing.decelerate}`,
  '@media (prefers-reduced-motion: reduce)': {
    animationName: 'thread-header-in',
    animationDuration: sdlMotion.duration.base,
  },
}

/**
 * The settings home (FE-701): one top for Profile, Account and Plan & billing,
 * the brand wave with Back, "Settings" and a link to each section. The group's
 * layout draws it, so it stays where it is while the section under it changes.
 * Each section's page draws only its own body, a `PageLayoutBody`.
 */
export function DashboardPageLayout({ children }: { children: ReactNode }) {
  const t = useI11n(bag).page
  const onBack = useGoBack()
  // Without the language, which changes no section.
  const path = stripLocalePrefix(usePathname())
  // The first body is just there; only one that replaces another arrives.
  const [body, setBody] = useState({ path, swapped: false })
  if (body.path !== path) setBody({ path, swapped: true })

  return (
    <PageLayout
      width="wide"
      tone="wave"
      title={t.title}
      sections={<SettingsSections />}
      onBack={onBack}
      backAriaLabel={t.backAria}
    >
      {/* Keyed, so that the next section's body is a new box and plays. */}
      <Box key={body.path} css={body.swapped ? bodySwapCss : undefined}>
        {children}
      </Box>
    </PageLayout>
  )
}
