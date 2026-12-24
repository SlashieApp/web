'use client'

import { Box, HStack, Heading, Stack, Text } from '@chakra-ui/react'
import Image from 'next/image'
import { useState } from 'react'
import { LuMapPin } from 'react-icons/lu'

import { ReportControl } from '@/content/trust/ReportControl'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import {
  sdlFocusRing,
  sdlMotion,
  sdlPressActiveCss,
  sdlTransitionWithPress,
} from '@/theme/styles'
import { Avatar, Badge, Card, Link, Rating, VerifiedTick } from '@ui'

import bag from '../../i11n.json'

const MAX_SKILL_CHIPS = 3

/** The photo's top corners: the card's radius, less its 1px border. */
const PHOTO_RADIUS = 'calc({radii.lg} - 1px)'

/** On a card with a photo of their work: the grid gives it two rows. */
export const WORK_PHOTO_ATTR = 'data-worker-work-photo'

export type WorkerSearchCardProps = {
  workerId: string
  name: string
  avatarUrl?: string | null
  verified?: boolean
  /**
   * The worker's title (BE-130, Slashie Pro), e.g. "Plumber". Shown as a pill
   * under the person; nothing without one (everyone here is a worker).
   */
  title?: string | null
  /**
   * Has Slashie Pro now (BE-137, `worker.hasPro`): a plum "Pro" badge beside
   * the title pill, or alone in that row (FE-580).
   */
  pro?: boolean
  subtitle?: string | null
  /** "4.9 (128)", from three reviews. */
  ratingLabel?: string | null
  /** "1.2 miles away", from the area searched; nothing until one is chosen. */
  distanceLabel?: string | null
  experienceLabel?: string | null
  serviceAreaLabel?: string | null
  skills?: readonly string[]
  /** A photo of their work: only a worker with one gets the tall card. */
  workPhotoUrl?: string | null
  profileHref: string
}

/**
 * Worker directory card (FE-703). It leads with the person: a round photo or
 * their initials, the name, then the rating and how far away they are. What
 * they do follows. A worker with photos of their work gets a tall card with
 * one of them on top; nobody gets an empty picture.
 *
 * The name is the link and covers the card. Report is a button beside it, not
 * inside it.
 */
export function WorkerSearchCard({
  workerId,
  name,
  avatarUrl,
  verified,
  title,
  pro = false,
  subtitle,
  ratingLabel,
  distanceLabel,
  experienceLabel,
  serviceAreaLabel,
  skills = [],
  workPhotoUrl,
  profileHref,
}: WorkerSearchCardProps) {
  const t = useI11n(bag).card
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null)
  const visibleSkills = skills.slice(0, MAX_SKILL_CHIPS)
  const extraSkillCount = skills.length - visibleSkills.length
  // A photo that will not load leaves the plain card, not an empty picture.
  const workPhoto =
    workPhotoUrl && workPhotoUrl !== failedPhoto ? workPhotoUrl : null
  const area = serviceAreaLabel
    ? formatMessage(t.servesArea, { area: serviceAreaLabel })
    : t.serviceAreaUnset

  return (
    <Box
      h="full"
      // A press is answered (motion group D): the card gives a little, as
      // every other card does. Not for a press on Report, which has its own.
      css={sdlPressActiveCss('[data-worker-card]:not(:has(button:active))')}
    >
      <Card
        data-worker-card=""
        p={0}
        maxW="full"
        w="full"
        h="full"
        position="relative"
        display="flex"
        flexDirection="column"
        bg="bg.surface"
        css={sdlTransitionWithPress(
          'background-color, border-color, box-shadow',
          sdlMotion.duration.base,
        )}
        _hover={{ boxShadow: 'e2' }}
      >
        {workPhoto ? (
          <Box
            {...{ [WORK_PHOTO_ATTR]: '' }}
            position="relative"
            w="full"
            // Alone in its row on a phone; in columns it fills what the two
            // rows leave above the person.
            // 35rem is where the results grid turns to columns.
            aspectRatio={3 / 2}
            css={{
              '@container (width >= 35rem)': {
                aspectRatio: 'auto',
                flex: 1,
                minHeight: '200px',
              },
            }}
            bg="bg.subtle"
            borderTopRadius={PHOTO_RADIUS}
            overflow="hidden"
          >
            <Image
              src={workPhoto}
              alt={formatMessage(t.workPhotoAlt, { name })}
              fill
              sizes="(min-width: 1280px) 400px, (min-width: 1024px) 33vw, (min-width: 600px) 50vw, 100vw"
              style={{ objectFit: 'cover' }}
              onError={() => setFailedPhoto(workPhoto)}
            />
          </Box>
        ) : null}

        {/* Under a photo the text is as tall as it needs and the photo takes the
            rest; without one it fills the card. */}
        <Stack gap={3} p={4} minW={0} flex={workPhoto ? undefined : 1}>
          <HStack gap={3} minW={0} align="center">
            <Avatar name={name} src={avatarUrl ?? undefined} size="person" />
            <Stack gap={0.5} flex={1} minW={0}>
              <HStack gap={1} minW={0} align="center">
                <Heading as="h3" size="sm" lineHeight="1.4" lineClamp={1}>
                  <Link
                    href={profileHref}
                    color="text.default"
                    _hover={{ textDecoration: 'none', color: 'text.default' }}
                    _after={{
                      content: '""',
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 'lg',
                    }}
                    _focusVisible={{ outline: 'none', _after: sdlFocusRing }}
                  >
                    {name}
                  </Link>
                </Heading>
                {verified ? (
                  <VerifiedTick label={t.verified} size={14} />
                ) : null}
              </HStack>
              {ratingLabel || distanceLabel ? (
                <HStack
                  columnGap={2}
                  rowGap={0}
                  flexWrap="wrap"
                  color="text.muted"
                  minW={0}
                >
                  {ratingLabel ? (
                    <Rating value={ratingLabel} label={t.rating} />
                  ) : null}
                  {distanceLabel ? (
                    <Text fontSize="sm">{distanceLabel}</Text>
                  ) : null}
                </HStack>
              ) : null}
            </Stack>
            {/* Above the link that covers the card. Its 44px reaches into the
                card's padding, so it takes no room from the name. */}
            <Box
              data-worker-report=""
              position="relative"
              zIndex={1}
              flexShrink={0}
              alignSelf="flex-start"
              mt={-3}
              me={-3}
              ms={-2}
            >
              <ReportControl
                kind="worker"
                targetId={workerId}
                targetTitle={name}
                variant="overflow"
              />
            </Box>
          </HStack>

          <Stack gap={2} minW={0} flex={1}>
            {title || pro ? (
              <HStack minW={0} gap={1.5}>
                {title ? (
                  <Badge
                    variant="neutral"
                    shape="pill"
                    size="sm"
                    minW={0}
                    maxW="full"
                    data-worker-title=""
                  >
                    {/* The badge is a flex box, so the "…" goes on this span. */}
                    <Box as="span" minW={0} truncate>
                      {title}
                    </Box>
                  </Badge>
                ) : null}
                {pro ? (
                  <Badge
                    variant="premium"
                    shape="pill"
                    size="sm"
                    flexShrink={0}
                    aria-label={t.proLabel}
                    data-worker-pro=""
                  >
                    {t.pro}
                  </Badge>
                ) : null}
              </HStack>
            ) : null}

            {subtitle ? (
              <Text fontSize="sm" lineClamp={2} lineHeight="1.4">
                {subtitle}
              </Text>
            ) : null}

            <Stack gap={1} color="text.muted" fontSize="xs" minW={0}>
              {experienceLabel ? <Text>{experienceLabel}</Text> : null}
              <HStack gap={1} minW={0}>
                <Box as="span" aria-hidden display="inline-flex" flexShrink={0}>
                  <LuMapPin size={12} strokeWidth={2} />
                </Box>
                <Text lineClamp={1}>{area}</Text>
              </HStack>
            </Stack>

            {/* At the foot of the card, so they line up along a row of cards. */}
            {visibleSkills.length > 0 ? (
              <HStack gap={1.5} flexWrap="wrap" pt={0.5} mt="auto">
                {visibleSkills.map((skill) => (
                  <Badge key={skill} variant="neutral" shape="pill" size="sm">
                    {skill}
                  </Badge>
                ))}
                {extraSkillCount > 0 ? (
                  <Badge variant="neutral" shape="pill" size="sm">
                    +{extraSkillCount}
                  </Badge>
                ) : null}
              </HStack>
            ) : null}
          </Stack>
        </Stack>
      </Card>
    </Box>
  )
}
