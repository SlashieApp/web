'use client'

import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import { LuCheck } from 'react-icons/lu'

import { COOKIE_BANNER_HEIGHT_VAR } from '@/app/cookieBannerLayout'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { SHORT_CONTACT_MQ } from '@/theme/breakpoints'
import { safeArea } from '@/theme/safeArea'
import { Button, Card, Link, SafetyNotice } from '@ui'

import type { PublicProfileModel } from '../../helpers/publicProfileModel'
import bag from '../../i11n.json'
import type { PublicProfilePageConfig } from '../../views'

export type ProfileContactProps = {
  contact: NonNullable<PublicProfilePageConfig['contact']>
  href: string
  /** First name for the button and helper copy. */
  firstName: string
  /**
   * Ask to quote with open tasks to pick from: the button opens the chooser
   * instead of following `href` (FE-507).
   */
  onAsk?: () => void
}

function useContactCopy({ contact, firstName }: ProfileContactProps) {
  const t = useI11n(bag).contact
  return {
    heading: t.heading,
    label: formatMessage(t.actions[contact.action], { name: firstName }),
    helper: formatMessage(t.helpers[contact.helper], { name: firstName }),
  }
}

function ContactButton({
  href,
  label,
  onAsk,
}: {
  href: string
  label: string
  onAsk?: () => void
}) {
  if (onAsk) {
    return (
      <Button type="button" w="full" size="lg" onClick={onAsk}>
        {label}
      </Button>
    )
  }
  return (
    <Button asChild w="full" size="lg">
      <Link href={href} _hover={{ textDecoration: 'none' }}>
        {label}
      </Link>
    </Button>
  )
}

/** Desktop sidebar: the one main action for this viewer. */
export function ProfileContactCard(props: ProfileContactProps) {
  const copy = useContactCopy(props)
  return (
    <Card
      layout="section"
      heading={copy.heading}
      display={{ base: 'none', lg: 'block' }}
    >
      <Text fontSize="sm" color="text.muted">
        {copy.helper}
      </Text>
      <ContactButton href={props.href} label={copy.label} onAsk={props.onAsk} />
      <SafetyNotice variant="inline" />
    </Card>
  )
}

/**
 * Below lg: the same action in a bar that sticks to the foot of the page. It
 * is the last thing in the page's own flow, so it has its own room there and
 * never hides the end of the page. It stays clear of the home bar and of the
 * cookie banner. In a window too short for that it does not stick.
 */
export function ProfileContactBar(props: ProfileContactProps) {
  const copy = useContactCopy(props)
  return (
    <Box
      display={{ base: 'block', lg: 'none' }}
      position="sticky"
      bottom={`max(16px, ${safeArea.bottom}, calc(var(${COOKIE_BANNER_HEIGHT_VAR}, 0px) + 8px))`}
      zIndex={10}
      containerType="inline-size"
      css={{ [`@media ${SHORT_CONTACT_MQ}`]: { position: 'static' } }}
      data-profile-contact-bar=""
    >
      <Stack
        gap={2}
        p={3}
        bg="bg.surface"
        borderRadius="xl"
        boxShadow="e3"
        css={{
          '@container (width >= 34rem)': {
            flexDirection: 'row',
            alignItems: 'center',
            gap: '{spacing.4}',
          },
        }}
      >
        <Text
          fontSize="xs"
          color="text.muted"
          textAlign="center"
          minW={0}
          css={{
            '@container (width >= 34rem)': { flex: 1, textAlign: 'start' },
          }}
        >
          {copy.helper}
        </Text>
        <Box
          flexShrink={0}
          css={{ '@container (width >= 34rem)': { maxWidth: '60%' } }}
        >
          <ContactButton
            href={props.href}
            label={copy.label}
            onAsk={props.onAsk}
          />
        </Box>
      </Stack>
    </Box>
  )
}

function CheckRow({ label, checked }: { label: string; checked: boolean }) {
  return (
    <HStack gap={2.5}>
      <Box
        boxSize="20px"
        borderRadius="full"
        bg={checked ? 'action.primary' : 'transparent'}
        borderWidth={checked ? 0 : '2px'}
        borderColor="border.strong"
        color="text.onGreen"
        display="flex"
        alignItems="center"
        justifyContent="center"
        flexShrink={0}
        aria-hidden
      >
        {checked ? <LuCheck size={11} strokeWidth={3.2} /> : null}
      </Box>
      <Text fontSize="sm" color={checked ? 'text.default' : 'text.muted'}>
        {label}
      </Text>
    </HStack>
  )
}

/** Contact checks only; the stats strip carries experience and jobs. */
export function ProfileTrustCard({
  model,
}: {
  model: Pick<
    PublicProfileModel,
    'verified' | 'phoneVerified' | 'emailVerified'
  >
}) {
  const t = useI11n(bag).trust
  return (
    <Card layout="section" heading={t.heading}>
      <Stack gap={3}>
        {model.verified ? <CheckRow label={t.identity} checked /> : null}
        <CheckRow
          label={model.phoneVerified ? t.phone : t.phoneOff}
          checked={model.phoneVerified}
        />
        <CheckRow
          label={model.emailVerified ? t.email : t.emailOff}
          checked={model.emailVerified}
        />
      </Stack>
      <Text fontSize="xs" color="text.muted">
        {t.note}
      </Text>
    </Card>
  )
}
