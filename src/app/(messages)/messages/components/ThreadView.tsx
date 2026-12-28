'use client'

import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import {
  Box,
  HStack,
  Skeleton,
  Stack,
  type StackProps,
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
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { flushSync } from 'react-dom'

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
import askAiBag from '@/content/askAi/i11n.json'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { FINGER_MQ, WEB_MQ } from '@/theme/breakpoints'
import { messageBoxField, sdlFocusRing, sdlMotion } from '@/theme/styles'
import { showAppToast } from '@/utils/appToast'
import { getGraphQLErrorCode } from '@/utils/graphqlErrors'
import { isComposing } from '@/utils/isComposing'
import { useApiErrorMessage } from '@/utils/useApiErrorMessage'
import { Button, Link, Textarea } from '@ui'

import {
  SHORT_THREAD,
  SHORT_THREAD_STEPS,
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
import { type TimelineTail, tailMove } from '../helpers/timelineTail'
import bag from '../i11n.json'
import {
  THREAD_VIEWS,
  type ThreadViewInput,
  getThreadView,
  threadOtherBooking,
} from '../views'
import { ThreadAskAi } from './ThreadAskAi'
import { ThreadAttentionRefresh } from './ThreadAttentionRefresh'
import { ThreadHeader } from './ThreadHeader'
import { THREAD_COMPOSER_ATTR, ThreadSheetProvider } from './ThreadSheet'
import { ThreadTimelineItem, type UnsentState } from './ThreadTimelineItem'

type Copy = (typeof bag)['en']

const MESSAGE_MAX = 2000

/**
 * The tallest the message box gets before it scrolls: about seven lines, three
 * in a short thread, where the rest is for the messages, and two in a tight
 * one, where a third would go behind the keyboard.
 */
const BOX_MAX_H = { rest: '160px', short: '88px', tight: '64px' } as const

/** Asked when a key or a tap arrives, so a trackpad plugged in since counts. */
const mainPointerIsFinger = () => window.matchMedia(FINGER_MQ).matches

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
  waiting,
  askAiThreadId,
  onSend,
}: {
  name: string
  t: Copy
  /** The thread is still on its way: the box is there, not yet to write in. */
  waiting: boolean
  /** The conversation Ask AI can help with: one about a task. */
  askAiThreadId: string | null
  /** The trimmed text: it joins the conversation and goes to the server. */
  onSend: (text: string) => void
}) {
  const [body, setBody] = useState('')
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const askAi = useI11n(askAiBag)
  const text = body.trim()

  const submit = () => {
    if (!text) return
    setBody('')
    onSend(text)
  }

  /** Ask AI's message goes in the box, to read and send. What was there can come back. */
  const putMessage = (message: string) => {
    setBody(message)
    if (!text) return
    showAppToast({
      title: askAi.messageReplaced,
      type: 'info',
      action: { label: askAi.undo, onClick: () => setBody(body) },
    })
  }

  const form = (
    <HStack
      as="form"
      align="flex-end"
      gap={2}
      px={rowPx(3)}
      pt={3}
      pb={lastRowPb(3)}
      css={{ [SHORT_THREAD]: { pt: 1.5, pb: lastRowPb(1.5) } }}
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
          [SHORT_THREAD_STEPS.short]: {
            minH: `min(var(--box-h, 0px), ${BOX_MAX_H.short})`,
          },
          [SHORT_THREAD_STEPS.tight]: {
            minH: `min(var(--box-h, 0px), ${BOX_MAX_H.tight})`,
          },
        }}
      >
        <Textarea
          ref={boxRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          readOnly={waiting}
          aria-disabled={waiting || undefined}
          // It waits looking as it will: the underline field's dashed edge does
          // not suit this box, and would flash as the thread lands.
          _disabled={{ cursor: 'default' }}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key !== 'Enter' || e.shiftKey || isComposing(e)) return
            // On a phone Enter makes a line, and only Send sends (FE-753).
            if (mainPointerIsFinger()) return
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
            [SHORT_THREAD_STEPS.short]: { maxH: BOX_MAX_H.short },
            [SHORT_THREAD_STEPS.tight]: { maxH: BOX_MAX_H.tight },
          }}
          autoresize
          {...messageBoxField}
          {...{ [THREAD_COMPOSER_ATTR]: '' }}
          placeholder={t.composerPlaceholder}
          aria-label={formatMessage(t.composerLabel, { name })}
        />
      </Box>
      {/* A tap leaves focus where it is, so the phone's keyboard stays open,
          or stays shut (FE-753). The greyed button too: it takes no mouse
          events, so a finger's tap goes through it to this box. */}
      <Box
        display="flex"
        onMouseDown={(e) => {
          if (mainPointerIsFinger()) e.preventDefault()
        }}
        css={{
          [`@media ${FINGER_MQ}`]: {
            '& > :disabled': { pointerEvents: 'none' },
          },
        }}
      >
        <Button type="submit" disabled={!text}>
          {t.send}
        </Button>
      </Box>
    </HStack>
  )

  // Ask AI's panel has a form of its own, so it stands beside this one. In a
  // short thread its row makes room while a message is being written.
  return (
    <Box
      borderTopWidth="1px"
      borderColor="border.default"
      css={{
        [SHORT_THREAD_STEPS.short]: {
          '&:has(textarea:focus) [data-ask-ai]': { display: 'none' },
        },
        [SHORT_THREAD_STEPS.tight]: { '& [data-ask-ai]': { display: 'none' } },
      }}
    >
      {askAiThreadId ? (
        <ThreadAskAi
          threadId={askAiThreadId}
          onMessage={putMessage}
          messageBox={() => boxRef.current}
        />
      ) : null}
      {form}
    </Box>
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
  waiting,
  askAiThreadId,
  onSend,
}: {
  view: Omit<ThreadViewInput, 'suspended' | 'otherBooking'>
  name: string
  t: Copy
  waiting: boolean
  askAiThreadId: string | null
  onSend: (text: string) => void
}) {
  const detail = useContext(TaskDetailContext)
  const suspended = Boolean(detail?.permissions.isFrozen)
  const otherBooking = detail ? threadOtherBooking(detail.view) : null
  const config =
    THREAD_VIEWS[getThreadView({ ...view, suspended, otherBooking })]
  if (config.layout !== 'conversation') return null

  if (config.composer === 'open') {
    return (
      <Composer
        name={name}
        t={t}
        waiting={waiting}
        askAiThreadId={askAiThreadId}
        onSend={onSend}
      />
    )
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
 * their places. Reduced motion: the fade only.
 *
 * Neither starts invisible: a thread you open shows at once (the wiki's "show
 * it at once" rule), so there is no blank frame between two threads, and a
 * story can read the conversation as soon as it mounts. There is no fill:
 * once it ends nothing is animating.
 *
 * From `lg` only: on a phone the whole pane slides in. `markArrival` decides
 * once, as the element mounts, so a window dragged across `lg` replays nothing.
 * A page that opens on a conversation has it there from the start.
 */
const threadArriveCss = {
  header: {
    flexShrink: 0,
    '&[data-arrives]': {
      animation: `thread-header-in ${sdlMotion.duration.moderate} ${sdlMotion.easing.decelerate}`,
    },
    '@media (prefers-reduced-motion: reduce)': {
      '&[data-arrives]': { animationDuration: sdlMotion.duration.base },
    },
  },
  body: {
    '&[data-arrives]': {
      animation: `thread-body-in ${sdlMotion.duration.moderate} ${sdlMotion.easing.decelerate}`,
    },
    '@media (prefers-reduced-motion: reduce)': {
      '&[data-arrives]': {
        animationName: 'thread-header-in',
        animationDuration: sdlMotion.duration.base,
      },
    },
  },
} as const

/** A ref for the two parts that move in {@link threadArriveCss}. */
function markArrival(node: HTMLElement | null) {
  if (node && window.matchMedia(`screen and ${WEB_MQ}`).matches) {
    node.setAttribute('data-arrives', '')
  }
}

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

/** A few bubbles where the messages will be. */
function SkeletonBubbles() {
  return (
    <Stack gap={3} aria-hidden>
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
  )
}

/**
 * First load with nothing to name the thread by (opened by its address): the
 * header bar and a few bubbles.
 */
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
      <Box px={rowPx(3, 6)} py={4}>
        <SkeletonBubbles />
      </Box>
    </Stack>
  )
}

/** The log's rows that are items, not day dividers. */
const LOG_ITEM = ':scope > :not([data-day])'

/** Puts focus on a row of the conversation, without scrolling to it. */
function focusItem(item: HTMLElement | null | undefined) {
  if (!item) return
  item.tabIndex = -1
  item.focus({ preventScroll: true })
}

function Centered(props: StackProps) {
  return (
    <Stack
      flex={1}
      align="center"
      justify="center"
      gap={3}
      px={rowPx(6)}
      textAlign="center"
      {...props}
    />
  )
}

/**
 * A thread that had the focus and then could not load hands it on to Try again,
 * not to the top of the page (FE-747). One opened by its address never had it,
 * so nothing moves.
 */
function useFocusToRetry() {
  const insideRef = useRef(false)
  const retryRef = useCallback((button: HTMLButtonElement | null) => {
    const lost = document.activeElement === document.body
    if (button && insideRef.current && lost)
      button.focus({ preventScroll: true })
  }, [])
  /** For whatever the thread shows. */
  const watched = {
    onFocus: () => {
      insideRef.current = true
    },
    // Not heard for what React takes off the page itself.
    onBlur: () => {
      insideRef.current = false
    },
  }
  return { retryRef, watched }
}

/** On the timeline's frame, so that the button over it can ask {@link NO_ROOM}. */
const timelineFrame = {
  containerType: 'size',
  containerName: 'timeline',
} as const

/** For `css`: the messages are not as tall as the button. */
const NO_ROOM = '@container timeline (height < 3.5rem)'

/**
 * Over the foot of the timeline while something has arrived below the reader
 * (FE-747). It fades in and out and takes no room. It is not read out: the log
 * has read the message already. With no room for it (a phone held sideways, its
 * keyboard open) it would cover the pin, so it waits.
 */
function NewMessageButton({
  ref,
  shown,
  label,
  onPress,
}: {
  ref: Ref<HTMLButtonElement>
  shown: boolean
  label: string
  onPress: () => void
}) {
  return (
    <Box
      position="absolute"
      bottom={2}
      insetX={0}
      display="flex"
      justifyContent="center"
      pointerEvents="none"
      opacity={shown ? 1 : 0}
      visibility={shown ? 'visible' : 'hidden'}
      css={{ [NO_ROOM]: { display: 'none' } }}
      // Hidden only once it has faded out.
      transition={
        shown
          ? `opacity ${sdlMotion.duration.base} ${sdlMotion.easing.decelerate}`
          : `opacity ${sdlMotion.duration.fast} ${sdlMotion.easing.accelerate}, visibility 0s linear ${sdlMotion.duration.fast}`
      }
    >
      <Button
        ref={ref}
        size="sm"
        variant="secondary"
        // A press must not take focus from the message box.
        onMouseDown={(e) => e.preventDefault()}
        onClick={onPress}
      >
        {label}
      </Button>
    </Box>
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
export function ThreadView({
  threadId,
  arrives = true,
}: {
  threadId: string | null
  /** It takes the place of what the pane showed, and moves in. */
  arrives?: boolean
}) {
  const t = useI11n(bag)
  const errorMessage = useApiErrorMessage(t.serverErrors)
  const locale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  const { threads, refetchThreads } = useMessages()
  const scrollRef = useRef<HTMLDivElement>(null)
  const columnRef = useRef<HTMLDivElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const earlierRef = useRef<HTMLButtonElement>(null)
  const newMessageRef = useRef<HTMLButtonElement>(null)
  const placeRef = useRef<ReturnType<typeof placeIn> | null>(null)
  const tailRef = useRef<TimelineTail | null>(null)
  /** Set while Load earlier waits for its rows to be on screen. */
  const olderShownRef = useRef<(() => void) | null>(null)
  /** Something has arrived below what the reader is looking at. */
  const [newBelow, setNewBelow] = useState(false)
  const [exhausted, setExhausted] = useState(false)
  /** Load earlier: `loaded` once older items have come, which is said aloud. */
  const [earlier, setEarlier] = useState<'idle' | 'loading' | 'loaded'>('idle')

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

  const { retryRef, watched } = useFocusToRetry()

  const thread = data?.thread ?? null
  const items = data?.threadItems ?? []
  const newestId = items[0]?.id
  const oldestId = items.at(-1)?.id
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
  const query = threadQueryState({ loading, thread, error })
  // While a thread is fetched for the first time, the inbox's row of it draws
  // everything but the messages (FE-747).
  const shown =
    thread ??
    (query === 'loading'
      ? (threads.find((row) => row.id === threadId) ?? null)
      : null)
  const view = {
    threadId,
    query: shown ? ('ready' as const) : query,
    thread: shown,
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

  // The end is on screen, by whatever road: "New message" has done its job.
  const reachedEnd = useCallback(() => {
    // A keyboard user who pressed it is left on the newest item, not nowhere.
    if (document.activeElement === newMessageRef.current) {
      const rows = logRef.current?.querySelectorAll<HTMLElement>(LOG_ITEM)
      focusItem(rows?.[rows.length - 1])
    }
    setNewBelow(false)
  }, [])

  // Something new at the foot: follow it down, or say it is there (FE-747).
  const newestIsMine = Boolean(items[0]?.isMine)
  const unsentKey = unsent.map((message) => message.id).join(' ')
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !threadId) return
    const next = {
      threadId,
      newestId,
      newestIsMine,
      unsentIds: unsentKey ? unsentKey.split(' ') : [],
    }
    const move = tailMove(
      tailRef.current,
      next,
      placeRef.current?.atEnd ?? true,
    )
    tailRef.current = next
    if (move === 'end') {
      el.scrollTop = el.scrollHeight
      placeRef.current = placeIn(el)
    } else if (move === 'offer') setNewBelow(true)
  }, [threadId, newestId, newestIsMine, unsentKey])

  const goToEnd = () => {
    const el = scrollRef.current
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el?.scrollTo({ top: el.scrollHeight, behavior: still ? 'auto' : 'smooth' })
  }

  // The timeline gets shorter and taller while it is read: the pins load, the
  // keyboard opens and closes, the message box grows. Who is at the newest item
  // keeps it in view, and who has scrolled up keeps the line at the bottom edge.
  const timelineRef = useCallback(
    (node: HTMLDivElement | null) => {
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
        if (placeRef.current.atEnd) reachedEnd()
      })
      observer.observe(node)
      return () => observer.disconnect()
    },
    [reachedEnd],
  )

  // A new callback for a new oldest row, so it runs as that row is put on
  // screen: what Load earlier waits for.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `oldestId` is when to run again
  const logNodeRef = useCallback(
    (node: HTMLDivElement | null) => {
      logRef.current = node
      if (!node) return
      olderShownRef.current?.()
      olderShownRef.current = null
    },
    [oldestId],
  )

  const loadEarlier = useCallback(async () => {
    const oldest = items.at(-1)
    const el = scrollRef.current
    if (!oldest || earlier === 'loading') return
    setEarlier('loading')
    const wasFirst = logRef.current?.querySelector<HTMLElement>(LOG_ITEM)
    /** How far down the conversation that row is, wherever it is scrolled to. */
    const firstAt = () =>
      el && wasFirst
        ? el.scrollTop +
          wasFirst.getBoundingClientRect().top -
          el.getBoundingClientRect().top
        : 0
    const firstWasAt = firstAt()
    // Apollo puts the older rows on screen some time after `fetchMore` answers.
    const olderShown = new Promise<void>((resolve) => {
      olderShownRef.current = resolve
    })
    let added = false
    try {
      const result = await fetchMore({ variables: { before: oldest.id } })
      const page = result.data?.threadItems ?? []
      added = page.some((row) => !items.some((item) => item.id === row.id))
      if (added) await olderShown
      if (page.length < THREAD_PAGE_SIZE) {
        // The button goes with the last page: focus stays in the conversation.
        if (document.activeElement === earlierRef.current) focusItem(wasFirst)
        // Gone now, so that the reader is put back without it.
        flushSync(() => setExhausted(true))
      }
      // Keep the reader where they were as the older items landed on top. They
      // may have scrolled, sent or been sent something in the meantime.
      const place = placeRef.current
      if (el && place)
        el.scrollTop = place.atEnd
          ? el.scrollHeight
          : place.foot - place.height + firstAt() - firstWasAt
    } catch (error) {
      // The button stays, to try again.
      showAppToast({ title: errorMessage(error, t.loadError), type: 'error' })
    } finally {
      // A frame on, so the older rows are in the log before it listens again
      // and they are not read out one by one.
      requestAnimationFrame(() => setEarlier(added ? 'loaded' : 'idle'))
    }
  }, [earlier, errorMessage, fetchMore, items, t.loadError])

  const toggleBlock = async () => {
    const party = shown?.otherParty
    if (!party) return
    const vars = { variables: { userId: party.userId } }
    try {
      await (shown.blockedByMe ? unblock(vars) : block(vars))
      showAppToast({
        title: formatMessage(shown.blockedByMe ? t.unblocked : t.blocked, {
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
      <Centered {...watched}>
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
            <Button
              ref={retryRef}
              size="sm"
              variant="secondary"
              onClick={() => refetch()}
            >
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

  if (!shown) return null
  const name = shown.otherParty?.name ?? shown.title
  const unsentById = new Map(unsent.map((message) => [message.id, message]))
  const rows = timelineRows(
    [...[...items].reverse(), ...unsent.map(outboxTimelineItem)],
    locale,
    t,
  )
  const pins = config.pins && shown.task != null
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

  const arrivalRef = arrives ? markArrival : undefined
  const conversation = (
    <>
      {pins ? <ThreadAttentionRefresh key={shown.task?.id} /> : null}
      <Box ref={arrivalRef} css={threadArriveCss.header}>
        <ThreadHeader thread={shown} onToggleBlock={() => void toggleBlock()} />
      </Box>

      <Stack flex={1} minH={0} gap={0} position="relative" {...timelineFrame}>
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
            if (now.atEnd) reachedEnd()
          }}
          flex={1}
          minH={0}
          overflowY="auto"
          // The end of the list does not pull the page along.
          overscrollBehavior="contain"
          px={rowPx(3, 6)}
        >
          {/* On the timeline itself this space could not give way, and in a
              very short thread it would push the message box off the screen. */}
          <Box py={4}>
            {thread ? (
              <Stack gap={3} ref={arrivalRef} css={threadArriveCss.body}>
                {items.length >= THREAD_PAGE_SIZE && !exhausted ? (
                  <Button
                    ref={earlierRef}
                    alignSelf="center"
                    size="sm"
                    variant="ghost"
                    loading={earlier === 'loading'}
                    onClick={() => void loadEarlier()}
                  >
                    {t.loadEarlier}
                  </Button>
                ) : null}
                {/* A log region reads new messages out as they arrive, not the
                    older ones Load earlier puts on top. */}
                <Stack
                  ref={logNodeRef}
                  gap={2}
                  role="log"
                  aria-label={shown.title}
                  aria-live={earlier === 'loading' ? 'off' : undefined}
                  css={{ '& > [tabindex]:focus-visible': sdlFocusRing }}
                >
                  {rows.map((row) =>
                    row.kind === 'day' ? (
                      <Text
                        key={row.key}
                        data-day=""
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
                        unsent={unsentFor(
                          unsentById.get(row.item.id),
                          t,
                          retry,
                        )}
                      />
                    ),
                  )}
                </Stack>
              </Stack>
            ) : (
              <Box aria-busy="true">
                <VisuallyHidden>{t.loading}</VisuallyHidden>
                <SkeletonBubbles />
              </Box>
            )}
          </Box>
        </Box>
        <NewMessageButton
          ref={newMessageRef}
          shown={newBelow}
          label={t.newMessage}
          onPress={goToEnd}
        />
        <VisuallyHidden aria-live="polite">
          {earlier === 'loaded' ? t.earlierLoaded : null}
        </VisuallyHidden>
      </Stack>

      <ThreadComposerArea
        view={view}
        name={name}
        t={t}
        waiting={!thread}
        askAiThreadId={shown.task ? shown.id : null}
        onSend={send}
      />
    </>
  )

  if (!pins || !shown.task) {
    return (
      <Stack flex={1} minH={0} gap={0} {...threadColumn} {...watched}>
        {conversation}
      </Stack>
    )
  }
  // The sheet rises from the foot of this column, over the composer (FE-543).
  return (
    <TaskDetailProvider
      taskId={shown.task.id}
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
        {...watched}
      >
        <ThreadSheetProvider
          container={columnRef}
          attention={shown.attention}
          locale={locale}
        >
          {conversation}
        </ThreadSheetProvider>
      </Stack>
    </TaskDetailProvider>
  )
}
