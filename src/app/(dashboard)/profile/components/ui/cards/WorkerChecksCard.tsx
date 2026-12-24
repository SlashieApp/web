'use client'

import { useQuery } from '@apollo/client/react'
import { HStack, Stack, Text } from '@chakra-ui/react'
import type { ProfileWorkerChecksQuery } from '@codegen/schema'
import { WorkerPublishState } from '@codegen/schema'
import { LuShieldCheck } from 'react-icons/lu'

import type { MeSnapshot } from '@/app/(auth)/store/user'
import { DashboardSectionCard } from '@/app/(dashboard)/components/layout/DashboardSectionCard'
import setupBag from '@/app/(stepflow)/worker/setup/i11n.json'
import { getRightToWorkCopy } from '@/app/(stepflow)/worker/setup/views/checks'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { Badge, Button, Link } from '@ui'

import ProfileWorkerChecks from '../../../graphql/ProfileWorkerChecks.gql'
import {
  type ProfileChecks,
  getProfileChecks,
} from '../../../helpers/workerChecks'
import bag from '../../../i11n.json'

/** Where the link goes: the three checks alone, in worker setup. */
export const WORKER_CHECKS_HREF = '/worker/setup?checks=1'

function CheckRow({
  label,
  badge,
  tone,
  notes = [],
}: {
  label: string
  badge: string
  tone: ProfileChecks['identity']['tone']
  notes?: string[]
}) {
  return (
    <Stack as="li" gap={1} listStyleType="none">
      <HStack justify="space-between" gap={3} align="center">
        <Text fontSize="sm" fontWeight={500}>
          {label}
        </Text>
        <Badge variant={tone} shape="pill" flexShrink={0}>
          {badge}
        </Badge>
      </HStack>
      {notes.map((note) => (
        <Text key={note} fontSize="sm" color="text.muted" lineHeight="tall">
          {note}
        </Text>
      ))}
    </Stack>
  )
}

/**
 * "Your checks" (FE-647): where ID, right to work and tax details stand, and
 * one link to the checks. Words and states are worker setup's. Only the
 * worker sees it; it never shows a share code or a tax number.
 */
export function WorkerChecksCard({
  checks,
  readOnly = false,
}: {
  checks: ProfileChecks
  /** Suspended: the statuses stay, the link goes. */
  readOnly?: boolean
}) {
  const t = useI11n(bag).checks
  const setup = useI11n(setupBag)
  const locale = useLocale()
  const rightToWork = setup.checks.rightToWork
  const rightNotes: string[] = []
  if (checks.rightToWork.explain) {
    const { state, passportOffered } = checks.rightToWork
    rightNotes.push(
      getRightToWorkCopy(rightToWork, state, passportOffered).body,
    )
  }
  if (checks.rightToWork.expiresAt) {
    rightNotes.push(
      formatMessage(rightToWork.expires, {
        date: new Date(checks.rightToWork.expiresAt).toLocaleDateString(
          locale === 'zh-hk' ? 'zh-HK' : 'en-GB',
          { dateStyle: 'long' },
        ),
      }),
    )
  }

  return (
    <DashboardSectionCard
      id="checks"
      title={t.title}
      description={t.description}
      icon={<LuShieldCheck aria-hidden />}
    >
      <Stack gap={4}>
        <Stack as="ul" gap={3} m={0} p={0}>
          <CheckRow
            label={setup.screens.identity.label}
            badge={setup.checks.identity.states[checks.identity.state].badge}
            tone={checks.identity.tone}
          />
          <CheckRow
            label={setup.screens.rightToWork.label}
            badge={rightToWork.states[checks.rightToWork.state].badge}
            tone={checks.rightToWork.tone}
            notes={rightNotes}
          />
          <CheckRow
            label={setup.screens.taxDetails.label}
            badge={
              setup.checks.taxDetails.states[checks.taxDetails.state].badge
            }
            tone={checks.taxDetails.tone}
          />
        </Stack>
        {readOnly ? null : (
          <HStack>
            <Button
              asChild
              minH="44px"
              variant={checks.action === 'finish' ? 'primary' : 'secondary'}
            >
              <Link
                href={WORKER_CHECKS_HREF}
                _hover={{ textDecoration: 'none' }}
              >
                {checks.action === 'finish' ? t.finish : t.view}
              </Link>
            </Button>
          </HStack>
        )}
      </Stack>
    </DashboardSectionCard>
  )
}

/**
 * Loads the checks for a worker who finished setup and shows the card when
 * the API can take the checks (the rule worker setup uses). Nothing shows
 * while it loads or if it fails: the card is extra, never a blocker.
 */
export function WorkerChecksSection({
  me,
  readOnly,
}: {
  me: MeSnapshot
  readOnly?: boolean
}) {
  const finishedSetup =
    Boolean(me.worker?.id) &&
    me.worker?.publishState !== WorkerPublishState.Draft
  const { data } = useQuery<ProfileWorkerChecksQuery>(ProfileWorkerChecks, {
    fetchPolicy: 'cache-and-network',
    skip: !finishedSetup,
  })
  const checks = getProfileChecks({
    finishedSetup,
    settings: data?.workerVerificationSettings,
    verification: data?.me?.worker?.verification,
  })
  return checks ? (
    <WorkerChecksCard checks={checks} readOnly={readOnly} />
  ) : null
}
