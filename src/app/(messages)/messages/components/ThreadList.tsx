'use client'

import {
  Badge,
  Box,
  HStack,
  Heading,
  Skeleton,
  Stack,
  Text,
  VisuallyHidden,
  useBreakpointValue,
} from '@chakra-ui/react'
import { ThreadItemType, ThreadKind } from '@codegen/schema'
import type { ThreadFieldsFragment } from '@codegen/schema'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { LuSearch, LuSlidersHorizontal, LuX } from 'react-icons/lu'

import { useUserStore } from '@/app/(auth)/store/user'
import { useMessages } from '@/app/(messages)/messages/context/MessagesProvider'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { SHORT_MQ } from '@/theme/breakpoints'
import { sdlFigure, sdlMotion } from '@/theme/styles'
import { useReorderTravel } from '@/utils/useReorderTravel'
import {
  Avatar,
  Button,
  Drawer,
  IconButton,
  Input,
  Link,
  RadioButton,
} from '@ui'

import { useInboxSearch } from '../context/InboxSearchProvider'
import { formatMessageTime, threadPreviewText } from '../helpers/messagesFormat'
import { rowPx } from '../helpers/messagesFrame'
import { INBOX_FILTERS, filterThreads } from '../helpers/messagesInbox'
import { threadTitle } from '../helpers/messagesThread'
import bag from '../i11n.json'
import { INBOX_VIEWS, getInboxView } from '../views'

type Copy = (typeof bag)['en']

/** Side padding of everything in the inbox. */
const INBOX_PX = rowPx(4)

/**
 * A row's fill (FE-621): rounded, and inset from the row's edges, so the
 * words keep 10px inside it. Hover and press draw it on the row itself. The
 * selected row's fill is one shape that slides between rows
 * (`SelectedRowFill`); a row draws its own only until that shape is placed.
 */
const ROW_FILL_INSET_X = {
  base: `calc(${INBOX_PX.base} - 10px)`,
  lg: '6px',
} as const
const ROW_FILL_INSET_Y = 4

function ThreadRow({
  thread,
  selected,
  ownFill,
  locale,
  t,
}: {
  thread: ThreadFieldsFragment
  selected: boolean
  /** Draw the selected fill on the row (before the sliding fill is placed). */
  ownFill: boolean
  locale: string
  t: Copy
}) {
  const system = thread.kind === ThreadKind.System
  const last = thread.lastItem
  const preview = threadPreviewText(last)
  const mine = last?.isMine && last.type === ThreadItemType.Message
  const unread = thread.unreadCount > 0

  return (
    <Link
      href={`/messages/${thread.id}`}
      aria-current={selected ? 'page' : undefined}
      data-thread-row={thread.id}
      display="flex"
      gap={3}
      px={INBOX_PX}
      py={3}
      position="relative"
      isolation="isolate"
      borderBottomWidth="1px"
      borderColor="border.default"
      color="text.default"
      _before={{
        content: '""',
        position: 'absolute',
        insetInline: ROW_FILL_INSET_X,
        insetBlock: `${ROW_FILL_INSET_Y}px`,
        zIndex: -1,
        borderRadius: 'md',
        bg: ownFill ? 'bg.subtle' : 'transparent',
        transitionProperty: 'background-color',
        transitionDuration: sdlMotion.duration.fast,
        transitionTimingFunction: sdlMotion.easing.standard,
      }}
      _hover={{ textDecoration: 'none', _before: { bg: 'bg.subtle' } }}
      // A press answers at once (motion group B), as the app's row does: a
      // finger never sees the hover fill. A full-width row does not scale.
      _active={{ _before: { bg: 'bg.subtle' } }}
      // On its way to a new place in the list a row hides the ones it passes,
      // so it brings its own fill if it is the selected one.
      css={{
        '&[data-travels]': { bg: 'bg.surface' },
        '&[data-travels="up"]': { zIndex: 1 },
        '&[data-travels][aria-current]::before': {
          bg: 'bg.subtle',
          transition: 'none',
        },
      }}
    >
      <Avatar
        name={system ? t.slashie : (thread.otherParty?.name ?? thread.title)}
        src={system ? undefined : (thread.otherParty?.avatarUrl ?? undefined)}
        size="md"
      />
      <Stack gap={0.5} minW={0} flex={1}>
        <HStack justify="space-between" gap={2}>
          <Text fontWeight={unread ? 600 : 500} fontSize="sm" truncate>
            {threadTitle(thread, t)}
          </Text>
          <Text fontSize="xs" color="text.muted" flexShrink={0}>
            {formatMessageTime(last?.createdAt ?? thread.updatedAt, locale, t)}
          </Text>
        </HStack>
        <Text fontSize="xs" color="text.muted" truncate>
          {system ? t.systemSubtitle : (thread.task?.title ?? thread.title)}
        </Text>
        <HStack justify="space-between" gap={2}>
          <Text
            fontSize="sm"
            color={unread ? 'text.default' : 'text.muted'}
            truncate
          >
            {mine ? `${t.you}: ${preview}` : preview}
          </Text>
          {unread ? (
            <Badge
              flexShrink={0}
              minW="20px"
              h="20px"
              px={1.5}
              borderRadius="full"
              justifyContent="center"
              bg="status.success.solid"
              color="text.onGreen"
              fontSize="11px"
              {...sdlFigure}
              aria-label={formatMessage(t.unread, {
                count: thread.unreadCount,
              })}
            >
              {thread.unreadCount > 99 ? '99+' : thread.unreadCount}
            </Badge>
          ) : null}
        </HStack>
      </Stack>
    </Link>
  )
}

/**
 * The selected row's fill: one shape that slides to the selected row and
 * keeps its momentum when the selection moves again mid-slide (a CSS
 * transition retargets from where it is). It is placed without a slide when
 * it first appears. When its row travels to a new place in the list it goes
 * with the row. Reduced motion: it is placed, never slid.
 */
function SelectedRowFill({
  nav,
  selectedId,
  rowsKey,
  onPlaced,
}: {
  /** The rows' container, once it is in the page. */
  nav: HTMLElement | null
  selectedId: string | null
  /** Changes when the rows change, so the fill is measured again. */
  rowsKey: string
  onPlaced: (placed: boolean) => void
}) {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null)
  // The first placement, and any placement after the fill was hidden, has
  // nowhere to slide from.
  const slideRef = useRef(false)

  // `selectedId` and `rowsKey` are read from the DOM, not the closure.
  // biome-ignore lint/correctness/useExhaustiveDependencies: measure again when the selection or the rows change
  useLayoutEffect(() => {
    if (!nav) return
    const measure = () => {
      const row = nav.querySelector<HTMLElement>(
        '[data-thread-row][aria-current="page"]',
      )
      setBox((prev) => {
        if (!row) return null
        const next = { top: row.offsetTop, height: row.offsetHeight }
        return prev && prev.top === next.top && prev.height === next.height
          ? prev
          : next
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(nav)
    return () => observer.disconnect()
  }, [nav, selectedId, rowsKey])

  const placed = box != null
  useEffect(() => {
    onPlaced(placed)
    slideRef.current = placed
  }, [placed, onPlaced])

  if (!box) return null
  return (
    <Box
      aria-hidden
      data-selected-row-fill=""
      position="absolute"
      top={0}
      insetInline={ROW_FILL_INSET_X}
      h={`${box.height - ROW_FILL_INSET_Y * 2 - 1}px`}
      borderRadius="md"
      bg="bg.subtle"
      pointerEvents="none"
      style={{
        transform: `translateY(${box.top + ROW_FILL_INSET_Y}px)`,
      }}
      transitionProperty="transform, height"
      transitionDuration={slideRef.current ? sdlMotion.duration.moderate : '0s'}
      transitionTimingFunction={sdlMotion.easing.standard}
      css={{
        '&:has(+ * > [data-travels][aria-current])': {
          transitionDuration: sdlMotion.duration.travel,
          transitionTimingFunction: sdlMotion.easing.travel,
        },
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    />
  )
}

/**
 * The search box and the filter button above the rows. The button opens a
 * drawer (a bottom sheet on phones) with one choice: picking it applies it
 * and closes the drawer. A dot on the button says a filter is on.
 */
function InboxSearch({ t }: { t: Copy }) {
  const { searchText, filter, setSearchText, setFilter } = useInboxSearch()
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const placement =
    useBreakpointValue({ base: 'bottom', lg: 'end' } as const, {
      fallback: 'base',
    }) ?? 'bottom'
  const filterOn = filter !== 'all'

  return (
    <HStack gap={2}>
      <Input
        ref={inputRef}
        pill
        type="search"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        placeholder={t.inbox.search}
        aria-label={t.inbox.search}
        autoComplete="off"
        enterKeyHint="search"
        rootProps={{ flex: 1, minW: 0 }}
        startElement={<LuSearch size={18} strokeWidth={2} aria-hidden />}
        endElement={
          searchText ? (
            <IconButton
              type="button"
              aria-label={t.inbox.clearSearch}
              boxSize="32px"
              minW="32px"
              minH="32px"
              onClick={() => {
                setSearchText('')
                inputRef.current?.focus()
              }}
            >
              <LuX size={16} strokeWidth={2} aria-hidden />
            </IconButton>
          ) : undefined
        }
      />
      <Box position="relative" flexShrink={0}>
        <IconButton
          ref={buttonRef}
          type="button"
          variant="outline"
          aria-label={filterOn ? t.inbox.filterActive : t.inbox.filter}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <LuSlidersHorizontal size={20} aria-hidden />
        </IconButton>
        {filterOn ? (
          <Box
            aria-hidden
            position="absolute"
            top="8px"
            right="8px"
            boxSize="12px"
            borderRadius="full"
            borderWidth="2px"
            borderColor="bg.surface"
            bg="action.primary"
            pointerEvents="none"
          />
        ) : null}
      </Box>
      <Drawer
        open={open}
        onOpenChange={setOpen}
        title={t.inbox.filter}
        placement={placement}
        finalFocusEl={() => buttonRef.current}
      >
        <Stack
          gap="form.alternativesGap"
          role="radiogroup"
          aria-label={t.inbox.filter}
        >
          {INBOX_FILTERS.map((value) => (
            <RadioButton
              key={value}
              role="radio"
              checked={filter === value}
              label={t.inbox.filters[value]}
              onChange={() => {
                setFilter(value)
                setOpen(false)
              }}
            />
          ))}
        </Stack>
      </Drawer>
    </HStack>
  )
}

/** A pause in typing this long is the end of a search, for the words below. */
const SEARCH_SETTLES_MS = 500

/**
 * What a screen reader hears of a search or a filter (FE-747): how many
 * conversations match, once it has settled. Always in the page, since a region
 * that arrives with its words is often not read. It empties while typing, so
 * the same number is heard again, and when a new message changes the number.
 */
function InboxResultStatus({
  count,
  t,
}: {
  /** The rows the list shows, or null while it can't say. */
  count: number | null
  t: Copy
}) {
  const { searchText, filter } = useInboxSearch()
  const active = filter !== 'all' || searchText.trim() !== ''
  const search = `${filter} ${searchText}`
  const [settled, setSettled] = useState<{
    search: string
    count: number
  } | null>(null)
  // For the timer: a message can change the number while the typing pauses.
  const countRef = useRef(count)
  useEffect(() => {
    countRef.current = count
  }, [count])

  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => {
      const found = countRef.current
      if (found !== null) setSettled({ search, count: found })
    }, SEARCH_SETTLES_MS)
    return () => clearTimeout(timer)
  }, [active, search])
  // Another search or another number: quiet until the next one settles.
  if (settled && (settled.search !== search || settled.count !== count)) {
    setSettled(null)
  }

  let words = ''
  if (settled?.count === 0) words = t.inbox.noMatchTitle
  else if (settled) {
    words = formatMessage(
      settled.count === 1 ? t.inbox.matchOne : t.inbox.matchMany,
      { count: settled.count },
    )
  }

  return (
    <VisuallyHidden aria-live="polite" data-inbox-status="">
      {words}
    </VisuallyHidden>
  )
}

/** First load: rows shaped like threads. */
function InboxSkeleton({ label }: { label: string }) {
  return (
    <Box aria-busy="true">
      <VisuallyHidden>{label}</VisuallyHidden>
      {[0, 1, 2].map((row) => (
        <HStack
          key={row}
          gap={3}
          px={INBOX_PX}
          py={3}
          borderBottomWidth="1px"
          borderColor="border.default"
          aria-hidden
        >
          <Skeleton boxSize="40px" borderRadius="full" flexShrink={0} />
          <Stack gap={2} flex={1}>
            <Skeleton h="14px" w="60%" borderRadius="md" />
            <Skeleton h="12px" w="85%" borderRadius="md" />
          </Stack>
        </HStack>
      ))}
    </Box>
  )
}

/**
 * Task threads and the Slashie thread, most recently active first: each row
 * names the other person (or, for the poster before booking, how many
 * workers quoted) over the task. Above them, a search box and a filter
 * narrow the list on the device (FE-362). What shows is the inbox's named
 * view (`getInboxView`, views/README.md).
 */
export function ThreadList({ selectedId }: { selectedId: string | null }) {
  const t = useI11n(bag)
  const locale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  const { threads, loading, error, refetchThreads } = useMessages()
  const { searchText, filter, setSearchText, setFilter } = useInboxSearch()
  const meId = useUserStore((s) => s.me?.id ?? null)
  const matches = useMemo(
    () => filterThreads(threads, { searchText, filter, meId }),
    [threads, searchText, filter, meId],
  )
  // State, not a ref: the fill measures once the container is in the page.
  const [nav, setNav] = useState<HTMLElement | null>(null)
  const [fillPlaced, setFillPlaced] = useState(false)
  const rowsKey = matches.map((thread) => thread.id).join(' ')
  const rowsRef = useRef<HTMLDivElement>(null)
  useReorderTravel(rowsRef, rowsKey, { sameItems: true })
  const { body, search } =
    INBOX_VIEWS[
      getInboxView({
        query: loading ? 'loading' : error ? 'error' : 'ready',
        threadCount: threads.length,
        matchCount: matches.length,
      })
    ]

  return (
    <>
      <Stack
        gap={3}
        px={INBOX_PX}
        py={4}
        borderBottomWidth="1px"
        borderColor="border.default"
      >
        <Heading as="h2" size="lg">
          {t.title}
        </Heading>
        {search ? <InboxSearch t={t} /> : null}
        <InboxResultStatus
          count={
            body === 'list' || body === 'noMatches' ? matches.length : null
          }
          t={t}
        />
      </Stack>
      <Box
        flex={1}
        minH={0}
        overflowY="auto"
        // In a short window the pane scrolls, not the rows (`MessagesScreen`).
        css={{
          [`@media ${SHORT_MQ}`]: { flex: 'none', overflow: 'visible' },
        }}
      >
        {body === 'skeleton' ? (
          <InboxSkeleton label={t.loading} />
        ) : body === 'error' ? (
          <Stack px={INBOX_PX} py={6} gap={3} align="flex-start" role="alert">
            <Text fontSize="sm">{t.loadError}</Text>
            <Button size="sm" variant="secondary" onClick={refetchThreads}>
              {t.retry}
            </Button>
          </Stack>
        ) : body === 'empty' ? (
          <Stack px={INBOX_PX} py={8} gap={1}>
            <Text fontWeight={500}>{t.emptyTitle}</Text>
            <Text fontSize="sm" color="text.muted">
              {t.emptyBody}
            </Text>
          </Stack>
        ) : body === 'noMatches' ? (
          <Stack px={INBOX_PX} py={8} gap={3} align="flex-start">
            <Text fontWeight={500}>{t.inbox.noMatchTitle}</Text>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setSearchText('')
                setFilter('all')
              }}
            >
              {t.inbox.clearSearchAndFilter}
            </Button>
          </Stack>
        ) : (
          <Box as="nav" ref={setNav} aria-label={t.title} position="relative">
            <SelectedRowFill
              nav={nav}
              selectedId={selectedId}
              rowsKey={rowsKey}
              onPlaced={setFillPlaced}
            />
            <Box ref={rowsRef}>
              {matches.map((thread) => (
                <ThreadRow
                  key={thread.id}
                  thread={thread}
                  selected={thread.id === selectedId}
                  ownFill={thread.id === selectedId && !fillPlaced}
                  locale={locale}
                  t={t}
                />
              ))}
            </Box>
          </Box>
        )}
      </Box>
    </>
  )
}
