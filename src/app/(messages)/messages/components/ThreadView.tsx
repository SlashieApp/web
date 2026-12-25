'use client'

import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import {
  Box,
  HStack,
  Skeleton,
  Stack,
  Text,
  VisuallyHidden,
} from '@chakra-ui/react'
import {
  FlashKind,
  type MarkThreadReadMutation,
  type MessageThreadQuery,
  type MessageThreadsQuery,
  type SendMessageMutation,
} from '@codegen/schema'
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import {
  THREAD_PAGE_SIZE,
  useMessages,
} from '@/app/(messages)/messages/context/MessagesProvider'
import BlockUser from '@/app/(messages)/messages/graphql/BlockUser.gql'
import MarkThreadRead from '@/app/(messages)/messages/graphql/MarkThreadRead.gql'
import MessageThread from '@/app/(messages)/messages/graphql/MessageThread.gql'
import MessageThreads from '@/app/(messages)/messages/graphql/MessageThreads.gql'
import SendMessage from '@/app/(messages)/messages/graphql/SendMessage.gql'
import UnblockUser from '@/app/(messages)/messages/graphql/UnblockUser.gql'
import { TaskDetailContext } from '@/app/(task)/tasks/[slug]/context/TaskDetailContext'
import { TaskDetailProvider } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { messageBoxField, sdlMotion } from '@/theme/styles'
import { showAppToast } from '@/utils/appToast'
import { getGraphQLErrorCode } from '@/utils/graphqlErrors'
import { useApiErrorMessage } from '@/utils/useApiErrorMessage'
import { Button, Link, Textarea } from '@ui'

import {
  SHORT_THREAD,
  lastRowPb,
  rowPx,
  threadColumn,
} from '../helpers/messagesFrame'
import {
  readAttemptKey,
  threadQueryState,
  timelineRows,
  unreadAfterRead,
} from '../helpers/messagesThread'
import {
  type OutboxMessage,
  inThreadOrder,
  outboxDelivered,
  outboxShown,
  outboxStore,
  sendRefusalReason,
} from '../helpers/outbox'
import { outboxTimelineItem } from '../helpers/outboxItem'
import bag from '../i11n.json'
import {
  THREAD_VIEWS,
  type ThreadViewInput,
  getThreadView,
  threadOtherBooking,
} from '../views'
import { ThreadAttentionRefresh } from './ThreadAttentionRefresh'
import { ThreadHeader } from './ThreadHeader'
import { THREAD_COMPOSER_ATTR, ThreadSheetProvider } from './ThreadSheet'
import { ThreadTimelineItem, type UnsentState } from './ThreadTimelineItem'

type Copy = (typeof bag)['en']

const MESSAGE_MAX = 2000

/**
 * The tallest the message box gets before it scrolls: about seven lines, or
 * three in a short thread, where the rest is for the messages.
 */
const BOX_MAX_H = { rest: '160px', short: '88px' } as const

/**
 * Where a browser has no `field-sizing`, the message box folds to one line on
 * every key to measure its text. The timeline would grow for that instant and
 * the reader lose their place, so the box's frame keeps its last height.
 */
function holdBoxHeight(frame: HTMLDivElement | null) {
  const box = frame?.querySelector('textarea')
  if (!frame || !box) return
  const observer = new MutationObserver(() =>
    frame.style.setProperty('--box-h', box.style.height),
  )
  observer.observe(box, { attributeFilter: ['style'] })
  return () => observer.disconnect()
}

/**
 * The message box. Send puts the message in the conversation at once and
 * empties the box (motion group B, Ryan 22 Nov): it never waits for the
 * server, so the next message can be written straight away.
 */
function Composer({
  name,
  t,
  onSend,
}: {
  name: string
  t: Copy
  /** The trimmed text: it joins the conversation and goes to the server. */
  onSend: (text: string) => void
}) {
  const [body, setBody] = useState('')
  const text = body.trim()

  const submit = () => {
    if (!text) return
    setBody('')
    onSend(text)
  }

  return (
    <HStack
      as="form"
      align="flex-end"
      gap={2}
      px={rowPx(3)}
      pt={3}
      pb={lastRowPb(3)}
      css={{ [SHORT_THREAD]: { pt: 1.5, pb: lastRowPb(1.5) } }}
      borderTopWidth="1px"
      borderColor="border.default"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Box
        ref={holdBoxHeight}
        flex={1}
        minW={0}
        minH="var(--box-h, 0px)"
        css={{
          [SHORT_THREAD]: {
            minH: `min(var(--box-h, 0px), ${BOX_MAX_H.short})`,
          },
        }}
      >
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing)
              return
            e.preventDefault()
            submit()
          }}
          rows={1}
          maxLength={MESSAGE_MAX}
          resize="none"
          minH="44px"
          maxH={BOX_MAX_H.rest}
          css={{
            // The field's own rule, which this prop would take away.
            fieldSizing: 'content',
            [SHORT_THREAD]: { maxH: BOX_MAX_H.short },
          }}
          autoresize
          {...messageBoxField}
          {...{ [THREAD_COMPOSER_ATTR]: '' }}
          placeholder={t.composerPlaceholder}
          aria-label={formatMessage(t.composerLabel, { name })}
        />
      </Box>
      <Button type="submit" disabled={!text}>
        {t.send}
      </Button>
    </HStack>
  )
}

/**
 * Under the timeline: the composer, or the line that says why you can't
 * send. A task thread runs inside its `TaskDetailProvider`: its
 * `permissions.isFrozen` (BE-108) turns the "once a quote is accepted" line
 * into "Messaging is paused" (`thread.suspended`), and its view says when
 * someone else is booked or done (BE-113), so the line says that instead.
 */
function ThreadComposerArea({
  view,
  name,
  t,
  onSend,
}: {
  view: Omit<ThreadViewInput, 'suspended' | 'otherBooking'>
  name: string
  t: Copy
  onSend: (text: string) => void
}) {
  const detail = useContext(TaskDetailContext)
  const suspended = Boolean(detail?.permissions.isFrozen)
  const otherBooking = detail ? threadOtherBooking(detail.view) : null
  const config =
    THREAD_VIEWS[getThreadView({ ...view, suspended, otherBooking })]
  if (config.layout !== 'conversation') return null

  if (config.composer === 'open') {
    return <Composer name={name} t={t} onSend={onSend} />
  }
  return (
    <Box
      px={rowPx(4)}
      pt={3}
      pb={lastRowPb(3)}
      css={{ [SHORT_THREAD]: { pt: 1.5, pb: lastRowPb(1.5) } }}
      borderTopWidth="1px"
      borderColor="border.default"
      bg="bg.subtle"
    >
      <Text fontSize="sm" color="text.muted">
        {formatMessage(t[config.composer], { name })}
      </Text>
    </Box>
  )
}

/**
 * What an unsent message says under its bubble. Nothing while it is on its
 * way or just sent (it looks like any message); once it has failed, the line
 * to tap, or the reason when trying again won't help.
 */
function unsentFor(
  message: OutboxMessage | undefined,
  t: Copy,
  retry: (message: OutboxMessage) => void,
): UnsentState | undefined {
  if (!message) return undefined
  if (message.status !== 'failed') return { failed: null }
  return message.reason
    ? {
        failed: {
          line: formatMessage(t.notSentBecause, { reason: message.reason }),
        },
      }
    : { failed: { line: t.notSent, onRetry: () => retry(message) } }
}

const SKELETON_BUBBLES = [
  { mine: false, w: '55%' },
  { mine: true, w: '40%' },
  { mine: false, w: '65%' },
  { mine: true, w: '30%' },
] as const

/** Within this many pixels of the end counts as reading the newest item. */
const AT_END_PX = 24

/** Where the reader is in the timeline, and how big it was when that was read. */
function placeIn(timeline: HTMLElement) {
  const { scrollTop, scrollHeight, clientHeight, clientWidth } = timeline
  const foot = scrollTop + clientHeight
  return {
    /** Reading the newest item. */
    atEnd: scrollHeight - foot <= AT_END_PX,
    /** How far down the conversation the timeline's bottom edge is. */
    foot,
    height: clientHeight,
    width: clientWidth,
  }
}

/**
 * A thread arriving in the pane (FE-621). The list and the pane's frame stay
 * where they are; what changed moves. The conversation settles in with an 8px
 * rise in 200ms, and the header only fades, so the name and the menu hold
 * their places.
 *
 * Neither starts invisible: a thread you open shows at once (the wiki's "show
 * it at once" rule), so there is no blank frame between two threads, and a
 * story can read the conversation as soon as it mounts. There is no fill:
 * once it ends nothing is animating. Reduced motion: the fade only.
 */
const threadArriveCss = {
  header: {
    flexShrink: 0,
    animation: `thread-header-in ${sdlMotion.duration.moderate} ${sdlMotion.easing.decelerate}`,
    '@keyframes thread-header-in': {
      from: { opacity: 0.3 },
      to: { opacity: 1 },
    },
    '@media (prefers-reduced-motion: reduce)': {
      animationDuration: sdlMotion.duration.base,
    },
  },
  body: {
    animation: `thread-body-in ${sdlMotion.duration.moderate} ${sdlMotion.easing.decelerate}`,
    '@keyframes thread-body-in': {
      from: { opacity: 0.3, transform: 'translateY(8px)' },
      to: { opacity: 1, transform: 'translateY(0)' },
    },
    '@media (prefers-reduced-motion: reduce)': {
      animationName: 'thread-header-in',
      animationDuration: sdlMotion.duration.base,
    },
  },
} as const

/**
 * The conversation fades out over its top 12px, so the edge under the header
 * and the pin never slices a line of text as it scrolls. The fade sits inside
 * the timeline's own 16px top padding: at the start of a thread nothing is
 * under it.
 */
const TIMELINE_TOP_FADE = {
  maskImage: 'linear-gradient(to bottom, transparent, #000 12px)',
  WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 12px)',
} as const

/** First load: the header bar and a few bubbles. */
function ThreadSkeleton({ label }: { label: string }) {
  return (
    <Stack flex={1} minH={0} gap={0} aria-busy="true">
      <VisuallyHidden>{label}</VisuallyHidden>
      <HStack
        px={rowPx(4, 5)}
        py={4}
        borderBottomWidth="1px"
        borderColor="border.default"
        aria-hidden
      >
        <Skeleton h="20px" w="50%" borderRadius="md" />
      </HStack>
      <Stack gap={3} px={rowPx(3, 6)} py={4} aria-hidden>
        {SKELETON_BUBBLES.map((bubble, index) => (
          <Skeleton
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder list
            key={index}
            alignSelf={bubble.mine ? 'flex-end' : 'flex-start'}
            h="40px"
            w={bubble.w}
            borderRadius="xl"
          />
        ))}
      </Stack>
    </Stack>
  )
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <Stack
      flex={1}
      align="center"
      justify="center"
      gap={3}
      px={rowPx(6)}
      textAlign="center"
    >
      {children}
    </Stack>
  )
}

/**
 * One conversation: header with the top pin (the booking card once booked),
 * timeline (oldest at the top), then the composer. Task threads run inside
 * the task's `TaskDetailProvider`, so the menu, the pin and the thread's sheet
 * share task detail's state and controls; the sheet (FE-543) rises over the
 * composer with a quote's or the booking's detail and actions. What shows is
 * the thread's named view (`getThreadView`, views/README.md).
 */
export function ThreadView({ threadId }: { threadId: string | null }) {
  const t = useI11n(bag)
  const errorMessage = useApiErrorMessage(t.serverErrors)
  const locale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  const { refetchThreads } = useMessages()
  const scrollRef = useRef<HTMLDivElement>(null)
  const columnRef = useRef<HTMLDivElement>(null)
  const placeRef = useRef<ReturnType<typeof placeIn> | null>(null)
  const [exhausted, setExhausted] = useState(false)
  const [loadingEarlier, setLoadingEarlier] = useState(false)

  const { data, loading, error, fetchMore, refetch } =
    useQuery<MessageThreadQuery>(MessageThread, {
      variables: { threadId: threadId ?? '', first: THREAD_PAGE_SIZE },
      skip: !threadId,
      fetchPolicy: 'cache-and-network',
    })
  const [markRead] = useMutation<MarkThreadReadMutation>(MarkThreadRead)
  const readTried = useRef<string | null>(null)
  const [block] = useMutation(BlockUser)
  const [unblock] = useMutation(UnblockUser)
  const [sendMessage] = useMutation<SendMessageMutation>(SendMessage)
  const apollo = useApolloClient()
  const outbox = useSyncExternalStore(
    outboxStore.subscribe,
    outboxStore.get,
    outboxStore.getServer,
  )

  const thread = data?.thread ?? null
  const items = data?.threadItems ?? []
  const newestId = items[0]?.id
  // Your messages the server has not confirmed yet: they show at once, after
  // everything it has sent (motion group B, Ryan 22 Nov).
  const serverIds = useMemo(
    () => new Set(items.map((item) => item.id)),
    [items],
  )
  const unsent = threadId ? outboxShown(outbox, threadId, serverIds) : []
  const lastUnsentId = unsent.at(-1)?.id
  // A sent message steps aside once the server's own item is in the
  // timeline; then it is done with.
  useEffect(() => {
    const done = outboxDelivered(outbox, serverIds)
    if (done.length) outboxStore.remove(done)
  }, [outbox, serverIds])

  /** To the server, one at a time per conversation. It never throws. */
  const deliver = useCallback(
    (message: OutboxMessage) =>
      inThreadOrder(message.threadId, async () => {
        try {
          const result = await sendMessage({
            variables: { threadId: message.threadId, body: message.body },
          })
          const item = result.data?.sendMessage
          if (!item) {
            outboxStore.fail(message.id, null)
            return
          }
          apollo.cache.updateQuery<MessageThreadQuery>(
            {
              query: MessageThread,
              variables: {
                threadId: message.threadId,
                first: THREAD_PAGE_SIZE,
              },
            },
            (prev) =>
              prev && !prev.threadItems.some((row) => row.id === item.id)
                ? { ...prev, threadItems: [item, ...prev.threadItems] }
                : prev,
          )
          outboxStore.sent(message.id, item.id)
          refetchThreads()
        } catch (error) {
          // Blocked, not yet allowed, a suspension: trying again won't
          // help, so the line says why.
          outboxStore.fail(
            message.id,
            sendRefusalReason(getGraphQLErrorCode(error), t.serverErrors),
          )
        }
      }),
    [apollo, refetchThreads, sendMessage, t.serverErrors],
  )
  const send = (text: string) => {
    if (!threadId) return
    void deliver(outboxStore.add(threadId, text))
  }
  const retry = (message: OutboxMessage) => {
    outboxStore.retry(message.id)
    void deliver(message)
  }
  const view = {
    threadId,
    query: threadQueryState({ loading, thread, error }),
    thread,
  }
  // Layout and pins; a suspension or someone else's booking only changes the
  // composer line, which `ThreadComposerArea` works out inside the task's
  // provider.
  const config =
    THREAD_VIEWS[
      getThreadView({ ...view, suspended: false, otherBooking: null })
    ]

  // Opening the thread, and each new item while it is open, marks it read.
  // The dot and the badge clear at once, without waiting for the server
  // (motion group B, Ryan 22 Nov); if it refuses, they come back.
  useEffect(() => {
    if (!thread || thread.unreadCount === 0) return
    const unread = thread.unreadCount
    // One try per state of the thread: a refusal puts the count back as it
    // was, which must not start the same request again.
    const key = readAttemptKey(thread.id, unread, newestId)
    if (readTried.current === key) return
    readTried.current = key
    markRead({
      variables: { threadId: thread.id },
      // The generated type leaves `__typename` out; the cache needs it to
      // find the thread.
      optimisticResponse: {
        markThreadRead: { __typename: 'Thread', id: thread.id, unreadCount: 0 },
      } as MarkThreadReadMutation,
      update: (cache) => {
        cache.updateQuery<MessageThreadsQuery>(
          { query: MessageThreads },
          (prev) =>
            prev?.me
              ? {
                  ...prev,
                  me: {
                    ...prev.me,
                    unreadMessageCount: unreadAfterRead(
                      prev.me.unreadMessageCount,
                      unread,
                    ),
                  },
                }
              : prev,
        )
      },
    })
      .then(() => refetchThreads())
      .catch(() => undefined)
  }, [markRead, newestId, refetchThreads, thread])

  // Follow the newest item down: the server's, or the one just written.
  const tailId = lastUnsentId ?? newestId
  useEffect(() => {
    if (!tailId) return
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [tailId])

  // The timeline gets shorter and taller while it is read: the pins load, the
  // keyboard opens and closes, the message box grows. Who is at the newest item
  // keeps it in view, and who has scrolled up keeps the line at the bottom edge.
  const timelineRef = useCallback((node: HTMLDivElement | null) => {
    scrollRef.current = node
    if (!node) return
    // A conversation opens at its newest item.
    placeRef.current = { ...placeIn(node), atEnd: true }
    const observer = new ResizeObserver(() => {
      const place = placeRef.current
      if (place?.atEnd) node.scrollTop = node.scrollHeight
      // In a new width every message wraps again, so the same distance down is
      // another line: the browser's own scroll anchoring does better there.
      else if (place?.width === node.clientWidth)
        node.scrollTop = place.foot - node.clientHeight
      placeRef.current = placeIn(node)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const loadEarlier = useCallback(async () => {
    const oldest = items.at(-1)
    const el = scrollRef.current
    if (!oldest || loadingEarlier) return
    setLoadingEarlier(true)
    const fromBottom = el ? el.scrollHeight - el.scrollTop : 0
    try {
      const result = await fetchMore({ variables: { before: oldest.id } })
      if ((result.data?.threadItems.length ?? 0) < THREAD_PAGE_SIZE) {
        setExhausted(true)
      }
      // Keep the reader where they were after older items land on top.
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - fromBottom
      })
    } finally {
      setLoadingEarlier(false)
    }
  }, [fetchMore, items, loadingEarlier])

  const toggleBlock = async () => {
    const party = thread?.otherParty
    if (!party) return
    const vars = { variables: { userId: party.userId } }
    try {
      await (thread.blockedByMe ? unblock(vars) : block(vars))
      showAppToast({
        title: formatMessage(thread.blockedByMe ? t.unblocked : t.blocked, {
          name: party.name,
        }),
        type: 'success',
      })
      void refetch()
    } catch (err) {
      showAppToast({
        title: errorMessage(err, t.blockFailed),
        type: 'error',
      })
    }
  }

  if (config.layout === 'pick') {
    return (
      <Centered>
        <Text color="text.muted" fontSize="sm">
          {t.pickThread}
        </Text>
      </Centered>
    )
  }

  if (config.layout === 'skeleton') return <ThreadSkeleton label={t.loading} />

  if (config.layout === 'status') {
    return (
      <Centered>
        <Stack gap={1} role={config.retry ? 'alert' : undefined}>
          <Text fontSize="sm" fontWeight={config.body ? 500 : 400}>
            {t[config.title]}
          </Text>
          {config.body ? (
            <Text fontSize="sm" color="text.muted">
              {t[config.body]}
            </Text>
          ) : null}
        </Stack>
        <HStack gap={3}>
          {config.retry ? (
            <Button size="sm" variant="secondary" onClick={() => refetch()}>
              {t.retry}
            </Button>
          ) : null}
          <Link href="/messages" fontSize="sm" fontWeight={500}>
            {t.back}
          </Link>
        </HStack>
      </Centered>
    )
  }

  if (!thread) return null
  const name = thread.otherParty?.name ?? thread.title
  const unsentById = new Map(unsent.map((message) => [message.id, message]))
  const rows = timelineRows(
    [...[...items].reverse(), ...unsent.map(outboxTimelineItem)],
    locale,
    t,
  )
  const pins = config.pins && thread.task != null
  // The newest reschedule or cancel request offers to open it (FE-543).
  const latestRequestId = [...items].find(
    (item) =>
      item.flashKind === FlashKind.RescheduleRequested ||
      item.flashKind === FlashKind.CancellationRequested,
  )?.id
  // The newest "Invoice sent" carries the invoice as a card (FE-641).
  const latestInvoiceId = [...items].find(
    (item) => item.flashKind === FlashKind.InvoiceSent,
  )?.id

  const conversation = (
    <>
      {pins ? <ThreadAttentionRefresh key={thread.task?.id} /> : null}
      <Box css={threadArriveCss.header}>
        <ThreadHeader
          thread={thread}
          onToggleBlock={() => void toggleBlock()}
        />
      </Box>

      <Box
        ref={timelineRef}
        css={TIMELINE_TOP_FADE}
        onScroll={(e) => {
          const now = placeIn(e.currentTarget)
          const last = placeRef.current
          // A new size moves the list too, and that is not the reader: the
          // observer above has still to put them back.
          if (last?.height !== now.height || last.width !== now.width) return
          placeRef.current = now
        }}
        flex={1}
        minH={0}
        overflowY="auto"
        // The end of the list does not pull the page along.
        overscrollBehavior="contain"
        px={rowPx(3, 6)}
      >
        {/* On the timeline itself this space could not give way, and in a very
            short thread it would push the message box off the screen. */}
        <Box py={4}>
          <Stack gap={3} css={threadArriveCss.body}>
            {items.length >= THREAD_PAGE_SIZE && !exhausted ? (
              <Button
                alignSelf="center"
                size="sm"
                variant="ghost"
                loading={loadingEarlier}
                onClick={() => void loadEarlier()}
              >
                {t.loadEarlier}
              </Button>
            ) : null}
            {/* A log region reads new messages out as they arrive. */}
            <Stack gap={2} role="log" aria-label={thread.title}>
              {rows.map((row) =>
                row.kind === 'day' ? (
                  <Text
                    key={row.key}
                    alignSelf="center"
                    pt={2}
                    fontSize="xs"
                    fontWeight={500}
                    color="text.muted"
                  >
                    {row.label}
                  </Text>
                ) : (
                  <ThreadTimelineItem
                    key={row.item.id}
                    item={row.item}
                    locale={locale}
                    showTime={row.showTime}
                    latestRequest={row.item.id === latestRequestId}
                    latestInvoice={row.item.id === latestInvoiceId}
                    unsent={unsentFor(unsentById.get(row.item.id), t, retry)}
                  />
                ),
              )}
            </Stack>
          </Stack>
        </Box>
      </Box>

      <ThreadComposerArea view={view} name={name} t={t} onSend={send} />
    </>
  )

  if (!pins || !thread.task) {
    return (
      <Stack flex={1} minH={0} gap={0} {...threadColumn}>
        {conversation}
      </Stack>
    )
  }
  // The sheet rises from the foot of this column, over the composer (FE-543).
  return (
    <TaskDetailProvider
      taskId={thread.task.id}
      captureView={false}
      // No status block here to play a success moment: keep the pop-up.
      confirmWithToast
    >
      <Stack
        ref={columnRef}
        data-thread-column=""
        flex={1}
        minH={0}
        gap={0}
        position="relative"
        overflow="hidden"
        {...threadColumn}
      >
        <ThreadSheetProvider
          container={columnRef}
          attention={thread.attention}
          locale={locale}
        >
          {conversation}
        </ThreadSheetProvider>
      </Stack>
    </TaskDetailProvider>
  )
}
