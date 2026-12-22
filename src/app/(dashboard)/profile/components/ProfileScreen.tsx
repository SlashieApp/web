'use client'

import { Box, Stack } from '@chakra-ui/react'
import { useCallback, useRef, useState } from 'react'

import { useAccountSuspended } from '@/app/(auth)/helpers/accountDisabled'
import { isPhoneVerified } from '@/app/(auth)/helpers/phoneVerification'
import { useUserStore } from '@/app/(auth)/store/user'
import { PageLayoutBody } from '@ui'

import { PROFILE_VIEWS, getProfileView } from '../views'
import {
  NextStepCard,
  PrivacyVisibilityCard,
} from './ui/cards/ProfileSidebarCards'
import { WorkerChecksSection } from './ui/cards/WorkerChecksCard'
import { WorkerProfileCard } from './ui/cards/WorkerProfileCard'
import {
  ProfileEditDrawer,
  type ProfileEditSection,
} from './ui/edit/ProfileEditDrawer'
import { ProfileIdentityHero } from './ui/hero/ProfileIdentityHero'

/** `?section=` values other pages link with, and the card each one means. */
const SECTION_IDS: Record<string, string> = {
  worker: 'worker-profile',
  preferences: 'visibility',
  visibility: 'visibility',
}

/**
 * Settings, Profile (views/README.md): how others see you. Hero, then the worker
 * card and the worker's own checks card (FE-647), with the next step and Visibility in the rail (next step first on
 * phones). Suspended makes every view read-only; the gate owns loading.
 */
export function ProfileScreen({
  initialEditSection = null,
}: {
  initialEditSection?: ProfileEditSection
}) {
  const me = useUserStore((s) => s.me)
  const suspended = useAccountSuspended(me)
  const [editSection, setEditSection] =
    useState<ProfileEditSection>(initialEditSection)
  const deepLinkHandledRef = useRef(false)

  const onRootRef = useCallback((node: HTMLDivElement | null) => {
    if (!node || deepLinkHandledRef.current) return
    deepLinkHandledRef.current = true
    const section = new URLSearchParams(window.location.search).get('section')
    const targetId =
      window.location.hash.slice(1) || (section ? SECTION_IDS[section] : null)
    if (!targetId) return
    requestAnimationFrame(() => {
      document
        .getElementById(targetId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }, [])

  if (!me) return null

  const config =
    PROFILE_VIEWS[
      getProfileView({
        workerPublishState: me.worker?.id ? me.worker.publishState : null,
        hiddenForVerification: Boolean(me.worker?.hiddenForVerification),
        phoneVerified: isPhoneVerified(me),
        isPrivate: me.settings.isProfilePrivate,
      })
    ]
  const nextStep =
    config.nextStep && !suspended ? (
      <NextStepCard step={config.nextStep} />
    ) : null

  return (
    <>
      <PageLayoutBody
        rootRef={onRootRef}
        width="wide"
        afterHeader={
          <Stack gap={4}>
            {nextStep ? (
              <Box display={{ base: 'block', lg: 'none' }}>{nextStep}</Box>
            ) : null}
            <ProfileIdentityHero
              me={me}
              config={config}
              readOnly={suspended}
              onEditPhoto={() => setEditSection('photo')}
              onEditDetails={() => setEditSection('personal')}
            />
          </Stack>
        }
        sidebar={
          <>
            {nextStep ? (
              <Box display={{ base: 'none', lg: 'block' }}>{nextStep}</Box>
            ) : null}
            <PrivacyVisibilityCard me={me} />
          </>
        }
      >
        <WorkerProfileCard
          me={me}
          variant={config.workerCard}
          readOnly={suspended}
          onEdit={() => setEditSection('worker')}
          onEditPhoto={() => setEditSection('photo')}
        />
        <WorkerChecksSection me={me} readOnly={suspended} />
      </PageLayoutBody>

      <ProfileEditDrawer section={editSection} onOpenChange={setEditSection} />
    </>
  )
}
