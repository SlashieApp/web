'use client'

import {
  Box,
  HStack,
  Heading,
  Image,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { LuAward } from 'react-icons/lu'

import { TaskCard } from '@/app/(task)/components/ui/TaskCard'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFocusRing } from '@/theme/styles'
import { Avatar, Badge, Button, Card, RatingStars } from '@ui'

import type {
  PublicCompletedJob,
  PublicProfileModel,
} from '../../helpers/publicProfileModel'
import bag from '../../i11n.json'
import type { PublicProfileSection } from '../../views'

const VISIBLE_SKILLS = 8
const LIST_LIMIT = 5
const PHOTO_LIMIT = 6

/** A skill or qualification longer than the card wraps inside its badge. */
const WRAPPING_BADGE = {
  whiteSpace: 'normal',
  height: 'auto',
  maxW: 'full',
  minW: 0,
  overflowWrap: 'anywhere',
} as const

/** One main-column block of a view, in the order the config lists them. */
export function ProfileSection({
  section,
  model,
  excludeTaskId,
}: {
  section: PublicProfileSection
  model: PublicProfileModel
  excludeTaskId: string | null
}) {
  const t = useI11n(bag)
  switch (section) {
    case 'about':
      return <ProfileAboutSection bio={model.bio} />
    case 'skills':
      return (
        <ProfileSkillsSection
          skills={model.skills}
          qualifications={model.qualifications}
        />
      )
    case 'work':
      return (
        <ProfileWorkSection
          jobs={model.completedJobs}
          total={model.completedJobsCount}
        />
      )
    case 'reviews':
      return <ProfileReviewsSection model={model} />
    case 'photos':
      return (
        <ProfilePhotosSection
          urls={model.portfolioUrls}
          name={model.name || t.fallbackName}
        />
      )
    case 'openTasks':
      return (
        <ProfileOpenTasksSection
          tasks={model.openTasks}
          excludeTaskId={excludeTaskId}
        />
      )
  }
}

function Stars({ value }: { value: number }) {
  const t = useI11n(bag).sections
  return (
    <>
      <RatingStars value={value} size="sm" aria-hidden />
      <Text srOnly>
        {formatMessage(t.starsLabel, { count: Math.round(value) })}
      </Text>
    </>
  )
}

function ShowAll({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      minH="44px"
      alignSelf="flex-start"
      aria-expanded={false}
      onClick={onClick}
    >
      {label}
    </Button>
  )
}

/**
 * A list's "Show all": the pressed button goes, so the focus moves to the
 * first row it brings. `firstHidden` goes on that row.
 */
function useShowAll() {
  const [all, setAll] = useState(false)
  const row = useRef<HTMLElement | null>(null)
  return {
    all,
    showAll: () => {
      flushSync(() => setAll(true))
      row.current?.focus({ preventScroll: true })
    },
    firstHidden: {
      ref: (node: HTMLElement | null) => {
        row.current = node
      },
      tabIndex: -1,
      _focusVisible: sdlFocusRing,
    },
  }
}

function rowBorder(index: number) {
  return index === 0
    ? { pt: 0 }
    : { pt: 3, borderTopWidth: '1px', borderColor: 'border.default' }
}

export function ProfileAboutSection({ bio }: { bio: string | null }) {
  const t = useI11n(bag).sections
  if (!bio) return null
  return (
    <Card layout="section" heading={t.about}>
      <Text color="text.default" whiteSpace="pre-line" lineHeight="tall">
        {bio}
      </Text>
    </Card>
  )
}

export function ProfileSkillsSection({
  skills,
  qualifications,
}: {
  skills: readonly string[]
  qualifications: readonly string[]
}) {
  const t = useI11n(bag).sections
  const { all: open, showAll, firstHidden } = useShowAll()
  if (skills.length + qualifications.length === 0) return null
  const visible = open ? skills : skills.slice(0, VISIBLE_SKILLS)
  const hidden = skills.length - visible.length

  return (
    <Card layout="section" heading={t.skills}>
      {skills.length > 0 ? (
        <HStack gap={2} flexWrap="wrap">
          {visible.map((skill, index) => (
            <Badge
              key={skill}
              variant="neutral"
              shape="pill"
              size="lg"
              {...WRAPPING_BADGE}
              {...(index === VISIBLE_SKILLS ? firstHidden : null)}
            >
              {skill}
            </Badge>
          ))}
          {hidden > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={false}
              onClick={showAll}
            >
              {formatMessage(t.skillsMore, { count: hidden })}
            </Button>
          ) : null}
        </HStack>
      ) : null}
      {qualifications.length > 0 ? (
        <Stack gap={2}>
          <Text fontSize="sm" fontWeight={500} color="text.default">
            {t.qualifications}
          </Text>
          <HStack gap={2} flexWrap="wrap">
            {qualifications.map((item) => (
              <Badge
                key={item}
                variant="neutral"
                shape="pill"
                size="lg"
                {...WRAPPING_BADGE}
              >
                <Box as="span" display="inline-flex" flexShrink={0} aria-hidden>
                  <LuAward size={14} />
                </Box>
                {item}
              </Badge>
            ))}
          </HStack>
          <Text fontSize="xs" color="text.muted">
            {t.qualificationsNote}
          </Text>
        </Stack>
      ) : null}
    </Card>
  )
}

function ProfileWorkSection({
  jobs,
  total,
}: {
  jobs: readonly PublicCompletedJob[]
  /** Every completed job; the list holds at most the newest 100. */
  total: number
}) {
  const t = useI11n(bag).sections
  const { all, showAll, firstHidden } = useShowAll()
  const visible = all ? jobs : jobs.slice(0, LIST_LIMIT)
  const count = Math.max(total, jobs.length)

  return (
    <Card
      layout="section"
      heading={t.work}
      headingAccessory={
        <Text fontSize="sm" color="text.muted">
          {count === 1 ? t.workCountOne : formatMessage(t.workCount, { count })}
        </Text>
      }
    >
      <Stack gap={3}>
        {visible.map((job, index) => (
          <Stack
            key={`${job.id}-${index}`}
            gap={0.5}
            {...rowBorder(index)}
            {...(index === LIST_LIMIT ? firstHidden : null)}
          >
            <Text fontWeight={500} color="text.default">
              {job.title}
            </Text>
            <HStack gap={2} flexWrap="wrap" fontSize="sm" color="text.muted">
              <Text as="span">
                {[job.category, job.areaLabel, job.completedLabel]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {job.rating != null ? <Stars value={job.rating} /> : null}
            </HStack>
          </Stack>
        ))}
      </Stack>
      {jobs.length > visible.length ? (
        <ShowAll
          label={formatMessage(t.showAllJobs, { count: jobs.length })}
          onClick={showAll}
        />
      ) : null}
    </Card>
  )
}

function ProfileReviewsSection({ model }: { model: PublicProfileModel }) {
  const t = useI11n(bag).sections
  const { all, showAll, firstHidden } = useShowAll()
  const reviews = model.reviews
  const visible = all ? reviews : reviews.slice(0, LIST_LIMIT)
  const count = model.ratingCount
  const average = model.ratingAverage
  const countLabel =
    count === 1 ? t.reviewsCountOne : formatMessage(t.reviewsCount, { count })

  return (
    <Card
      id="reviews"
      layout="section"
      heading={t.reviews}
      scrollMarginTop="6rem"
    >
      {count === 0 ? (
        <Text color="text.muted">{t.reviewsEmpty}</Text>
      ) : average != null ? (
        <HStack gap={3} align="center">
          <Text
            fontFamily="heading"
            fontSize="4xl"
            fontWeight={600}
            lineHeight="1"
            color="text.default"
            fontVariantNumeric="tabular-nums"
            aria-hidden
          >
            {average.toFixed(1)}
          </Text>
          <Stack gap={1}>
            <Stars value={average} />
            <Text fontSize="sm" color="text.muted">
              {countLabel}
            </Text>
          </Stack>
        </HStack>
      ) : (
        <Stack gap={0.5}>
          <Text fontWeight={500} color="text.default">
            {countLabel}
          </Text>
          <Text fontSize="sm" color="text.muted">
            {t.reviewsThreshold}
          </Text>
        </Stack>
      )}
      {visible.length > 0 ? (
        <Stack gap={3}>
          {visible.map((review, index) => (
            <Stack
              key={review.id}
              gap={1}
              pt={3}
              borderTopWidth="1px"
              borderColor="border.default"
              {...(index === LIST_LIMIT ? firstHidden : null)}
            >
              <HStack gap={3} align="center">
                <Avatar
                  size="sm"
                  name={review.authorName ?? t.anonymousAuthor}
                  src={review.authorAvatarUrl ?? undefined}
                  // The API gives a first name and, when the name has one, a
                  // last initial (FE-636). Without it, one letter.
                  initials={review.authorInitials ?? undefined}
                  fallback={review.authorName ? 'initial' : 'icon'}
                />
                <Stack gap={0} flex="1" minW={0}>
                  <Text fontSize="sm" fontWeight={500} color="text.default">
                    {review.authorName ?? t.anonymousAuthor}
                  </Text>
                  <Text fontSize="xs" color="text.muted">
                    {[
                      review.from === 'worker' ? t.fromWorker : t.fromCustomer,
                      review.createdLabel,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </Stack>
                <HStack gap={1} flexShrink={0}>
                  <Stars value={review.stars} />
                </HStack>
              </HStack>
              {review.jobTitle ? (
                <Text fontSize="xs" color="text.muted">
                  {formatMessage(t.aboutJob, { job: review.jobTitle })}
                </Text>
              ) : null}
              {review.comment ? (
                <Text fontSize="sm" color="text.default" whiteSpace="pre-line">
                  {review.comment}
                </Text>
              ) : null}
            </Stack>
          ))}
        </Stack>
      ) : null}
      {reviews.length > visible.length ? (
        <ShowAll
          label={formatMessage(t.showAllReviews, { count: reviews.length })}
          onClick={showAll}
        />
      ) : null}
    </Card>
  )
}

function ProfilePhotosSection({
  urls,
  name,
}: {
  urls: readonly string[]
  name: string
}) {
  const t = useI11n(bag).sections
  return (
    <Card layout="section" heading={t.photos}>
      <Box w="full" containerType="inline-size">
        <SimpleGrid
          columns={2}
          gap={3}
          css={{
            '@container (width >= 25rem)': {
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            },
          }}
        >
          {urls.slice(0, PHOTO_LIMIT).map((url, index) => (
            <Box
              key={url}
              borderRadius="lg"
              overflow="hidden"
              borderWidth="1px"
              borderColor="border.default"
              aspectRatio={4 / 3}
              bg="bg.subtle"
            >
              <Image
                src={url}
                alt={formatMessage(t.photoAlt, { name, index: index + 1 })}
                w="full"
                h="full"
                objectFit="cover"
                loading="lazy"
                display="block"
              />
            </Box>
          ))}
        </SimpleGrid>
      </Box>
    </Card>
  )
}

function ProfileOpenTasksSection({
  tasks,
  excludeTaskId,
}: {
  tasks: PublicProfileModel['openTasks']
  excludeTaskId: string | null
}) {
  const t = useI11n(bag).sections

  if (tasks.length === 0) {
    return (
      <Card layout="section" heading={t.openTasks}>
        <Text color="text.muted">
          {excludeTaskId ? t.openTasksEmptyOther : t.openTasksEmpty}
        </Text>
      </Card>
    )
  }

  // The task cards are cards already, so the list sits under a plain heading.
  return (
    <Stack gap={3} as="section" aria-labelledby="profile-open-tasks">
      <Heading
        as="h3"
        id="profile-open-tasks"
        fontSize={{ base: '16px', md: '20px' }}
        fontWeight={500}
        letterSpacing={{ base: '0', md: '-0.015em' }}
        color="text.default"
      >
        {t.openTasks}
      </Heading>
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          detailsHref={`/tasks/${task.id}`}
          showDetailsCta
          activateAriaLabel={formatMessage(t.viewTask, { title: task.title })}
        />
      ))}
    </Stack>
  )
}
