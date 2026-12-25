'use client'

import { Box, HStack, Heading, Stack, Text } from '@chakra-ui/react'
import { useCallback, useState } from 'react'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { isGoingBack, readPlace, savePlace } from '@/utils/usePlaceMemory'
import { Button, Link } from '@ui'

import { RefreshingBar } from '../../../components/ui/RefreshingBar'
import type { MyTaskHubSection } from '../../helpers/myTasksHub'
import bag from '../../i11n.json'
import type { MyTasksAction, MyTasksViewConfig } from '../../views'
import { MyTaskCard, MyTasksListSkeleton } from './MyTaskCard'

/** Past shows the newest few until asked for the rest. */
const PAST_PREVIEW = 3

/** Past left showing all is kept with the places, for the way back to it. */
const PAST_OPEN = '/tasks#past'

export type MyTasksListProps = {
  config: MyTasksViewConfig
  /** Upcoming, Open and Past, in that order. */
  sections: readonly MyTaskHubSection[]
  /** Search, a category or Hosted / Quoted is set: only sections with matches show, Past in full. */
  filtered: boolean
  /** The last load or refresh failed: the note and Try again. */
  failed: boolean
  /** A new search is loading; the rows on screen are the ones before it. */
  busy?: boolean
  onRetry: () => void
  onClearFilters: () => void
}

function ActionButton({
  action,
  primary,
  onRetry,
  onClearFilters,
}: {
  action: MyTasksAction
  primary: boolean
  onRetry: () => void
  onClearFilters: () => void
}) {
  const t = useI11n(bag)
  const label = t.views.actions[action]
  const variant = primary ? 'primary' : 'secondary'
  if (action === 'postTask' || action === 'browseTasks') {
    return (
      <Button asChild variant={variant}>
        <Link
          href={action === 'postTask' ? '/tasks/create' : '/search'}
          _hover={{ textDecoration: 'none' }}
        >
          {label}
        </Link>
      </Button>
    )
  }
  return (
    <Button
      type="button"
      variant={variant}
      onClick={action === 'retry' ? onRetry : onClearFilters}
    >
      {label}
    </Button>
  )
}

/**
 * One section. Upcoming is in cards; Open and Past are flat rows with the
 * same content, Past collapsed to the newest few unless filtering. An empty
 * section says so.
 */
function Section({
  section,
  filtered,
  first,
}: {
  section: MyTaskHubSection
  filtered: boolean
  /** The first section shown takes no rule above it. */
  first: boolean
}) {
  const t = useI11n(bag)
  const [showAll, setShowAll] = useState(false)
  // Past is as it was left after a Back: the place in the list means nothing
  // otherwise. A frame later, when the browser's Back has been heard.
  const onPastRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const frame = requestAnimationFrame(() => {
      if (!isGoingBack()) savePlace(PAST_OPEN, 0)
      else if (readPlace(PAST_OPEN)) setShowAll(true)
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  const label = t.sections[section.id]
  const collapsible =
    section.id === 'past' && !filtered && section.rows.length > PAST_PREVIEW
  const rows =
    collapsible && !showAll ? section.rows.slice(0, PAST_PREVIEW) : section.rows

  return (
    <Stack
      as="section"
      ref={section.id === 'past' ? onPastRef : undefined}
      gap={3}
      aria-label={label}
      data-my-tasks-section={section.id}
      // Home's full-width hairline between the sections (FE-560).
      pt={first ? 0 : 8}
      borderTopWidth={first ? 0 : '1px'}
      borderColor="border.default"
    >
      <Heading
        as="h2"
        fontSize="lg"
        fontWeight={500}
        color="text.default"
        letterSpacing="-0.01em"
      >
        {label}
      </Heading>
      {rows.length === 0 ? (
        <Text fontSize="sm" color="text.muted">
          {t.sectionEmpty[section.id]}
        </Text>
      ) : (
        // Hairline rows, never a card per task (Ryan, 13 Nov): a 1px line
        // above each row. The section's full-width rule closes the list, so
        // the list draws no line of its own under the last row.
        <Stack as="ul" gap={0} listStyleType="none" m={0} p={0}>
          {rows.map((row) => (
            <li key={row.id}>
              <MyTaskCard
                row={row}
                layout={section.id === 'upcoming' ? 'card' : 'row'}
              />
            </li>
          ))}
        </Stack>
      )}
      {collapsible ? (
        <Button
          type="button"
          variant="ghost"
          alignSelf="flex-start"
          onClick={() => {
            savePlace(PAST_OPEN, showAll ? 0 : 1)
            setShowAll(!showAll)
          }}
        >
          {showAll
            ? t.showFewer
            : formatMessage(t.showAll, { count: section.rows.length })}
        </Button>
      ) : null}
    </Stack>
  )
}

/**
 * The list column of My Tasks, rendered from the view config: placeholders,
 * a message with its buttons, or the sections (Upcoming, Open, Past). No
 * status logic here; `getMyTasksView` picks the config and
 * `buildMyTasksHub` the sections.
 */
export function MyTasksList({
  config,
  sections,
  filtered,
  failed,
  busy = false,
  onRetry,
  onClearFilters,
}: MyTasksListProps) {
  const t = useI11n(bag)

  if (config.body === 'skeleton') {
    return (
      <Stack aria-busy="true">
        <Text srOnly aria-live="polite">
          {t.loading}
        </Text>
        <MyTasksListSkeleton />
      </Stack>
    )
  }

  if (config.body === 'message' && config.message) {
    const copy = t.views[config.message]
    // A failed load shows one fixed translated line, never the server's own
    // message (FE-532): the error copy carries its own `description`.
    const description = 'description' in copy ? copy.description : null
    return (
      <Stack
        gap={3}
        maxW="36rem"
        py={4}
        role={config.message === 'error' ? 'alert' : undefined}
      >
        <Heading as="h2" size="md" color="text.default">
          {copy.title}
        </Heading>
        {description ? (
          <Text fontSize="sm" color="text.muted" lineHeight="1.5">
            {description}
          </Text>
        ) : null}
        <HStack gap={2} flexWrap="wrap">
          {config.actions.map((action, index) => (
            <ActionButton
              key={action}
              action={action}
              primary={index === 0}
              onRetry={onRetry}
              onClearFilters={onClearFilters}
            />
          ))}
        </HStack>
      </Stack>
    )
  }

  // While filtering, a section with no matches is left out.
  const shown = filtered
    ? sections.filter((section) => section.rows.length > 0)
    : sections

  return (
    <Stack gap={8} position="relative" aria-busy={busy || undefined}>
      {busy ? <RefreshingBar top={-2} /> : null}
      {failed ? (
        <HStack
          gap={3}
          role="alert"
          justify="space-between"
          align="center"
          flexWrap="wrap"
        >
          <Text fontSize="sm" color="text.muted">
            {t.views.error.description}
          </Text>
          <Button type="button" variant="ghost" size="sm" onClick={onRetry}>
            {t.views.actions.retry}
          </Button>
        </HStack>
      ) : null}
      {shown.map((section, index) => (
        <Section
          key={section.id}
          section={section}
          filtered={filtered}
          first={index === 0}
        />
      ))}
      <Box aria-hidden h={1} />
    </Stack>
  )
}
