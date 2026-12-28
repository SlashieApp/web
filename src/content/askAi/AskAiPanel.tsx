'use client'

import {
  Box,
  HStack,
  Spinner,
  Stack,
  Text,
  VisuallyHidden,
  Wrap,
} from '@chakra-ui/react'
import { type KeyboardEvent, useRef } from 'react'
import { LuCheck } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'
import { FINGER_MQ } from '@/theme/breakpoints'
import { messageBoxField } from '@/theme/styles'
import { isComposing } from '@/utils/isComposing'
import { useApiErrorMessage } from '@/utils/useApiErrorMessage'
import { Button, Drawer, DrawerBar, Link, Textarea } from '@ui'

import {
  ASK_AI_QUESTION_MAX,
  type AskAiDraft,
  askAiSuggestions,
} from './askAiChat'
import bag from './i11n.json'
import type { AskAiState } from './useAskAi'

type Copy = (typeof bag)['en']

/** An answer starts at the top of what shows, with its question above it. */
function showRound(node: HTMLElement | null) {
  node?.closest('[data-ask-ai-round]')?.scrollIntoView({ block: 'start' })
}

function Question({ t, text }: { t: Copy; text: string }) {
  return (
    <Box
      alignSelf="flex-end"
      maxW="85%"
      px={4}
      py={2.5}
      borderRadius="lg"
      bg="bg.subtle"
    >
      <VisuallyHidden>{t.you}: </VisuallyHidden>
      <Text as="span" whiteSpace="pre-wrap" overflowWrap="anywhere">
        {text}
      </Text>
    </Box>
  )
}

/** What it wrote for a field, with the button that puts it there. */
function Draft({
  t,
  draft,
  applied,
  onUse,
  onUndo,
}: {
  t: Copy
  draft: AskAiDraft
  applied: boolean
  onUse: () => void
  onUndo: () => void
}) {
  const copy = t.drafts[draft.field]
  return (
    <Stack
      gap={3}
      p={4}
      borderWidth="1px"
      borderColor="border.default"
      borderRadius="lg"
      data-ask-ai-draft={draft.field}
    >
      <Stack gap={1}>
        <Text fontSize="sm" fontWeight={500} color="text.muted">
          {copy.label}
        </Text>
        <Text whiteSpace="pre-wrap" overflowWrap="anywhere">
          {draft.text}
        </Text>
      </Stack>
      {/* One button that changes, so the focus stays on it. */}
      <HStack justify="space-between" gap={3} flexWrap="wrap">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={applied ? onUndo : onUse}
        >
          {applied ? t.undo : copy.use}
        </Button>
        <HStack
          gap={1.5}
          fontSize="sm"
          color="status.success.fg"
          aria-live="polite"
        >
          {applied ? (
            <>
              <LuCheck size={16} aria-hidden />
              {t.used}
            </>
          ) : null}
        </HStack>
      </HStack>
    </Stack>
  )
}

/**
 * Ask AI (FE-769): a panel at the side, the whole screen on a phone. It only
 * suggests. A draft goes in the form or the message box when its button is
 * pressed, and the person posts or sends it themselves. Questions to ask next
 * show once an answer is there, never while one is on its way or has failed.
 */
export function AskAiPanel({
  about,
  state,
  finalFocusEl,
}: {
  about: 'task' | 'thread'
  state: AskAiState
  finalFocusEl?: () => HTMLElement | null
}) {
  const t = useI11n(bag)
  const errorMessage = useApiErrorMessage(t.errors)
  const logRef = useRef<HTMLDivElement>(null)
  const { chat, question, setQuestion, ask } = state
  const waiting = chat.pending !== null
  const suggestions = askAiSuggestions(chat, t.starters[about])
  const lastId = chat.rounds.at(-1)?.id

  return (
    <Drawer
      open={state.open}
      onOpenChange={state.setOpen}
      title={t.name}
      description={t.about[about]}
      placement="end"
      endsInBar
      finalFocusEl={finalFocusEl}
    >
      <Stack
        ref={logRef}
        role="log"
        aria-label={t.chatLabel}
        aria-busy={waiting}
        tabIndex={-1}
        flex={1}
        gap={6}
        pb={6}
        _focusVisible={{ outline: 'none' }}
      >
        {chat.rounds.map(({ id, question: asked, reply }) => (
          <Stack key={id} gap={3} data-ask-ai-round="">
            <Question t={t} text={asked} />
            <Stack ref={id === lastId ? showRound : undefined} gap={3}>
              <Text whiteSpace="pre-wrap" overflowWrap="anywhere">
                {reply.text}
              </Text>
              {reply.drafts.map((draft) => (
                <Draft
                  key={draft.field}
                  t={t}
                  draft={draft}
                  applied={state.isApplied(id, draft.field)}
                  onUse={() => state.applyDraft(id, draft)}
                  onUndo={() => state.undoDraft(draft.field)}
                />
              ))}
            </Stack>
          </Stack>
        ))}
        {chat.pending !== null ? (
          <Stack gap={3} data-ask-ai-round="">
            <Question t={t} text={chat.pending} />
            <HStack ref={showRound} gap={2} color="text.muted">
              <Spinner size="sm" aria-hidden />
              <Text>{t.thinking}</Text>
            </HStack>
          </Stack>
        ) : null}
      </Stack>

      <DrawerBar
        as="form"
        flexDirection="column"
        alignItems="stretch"
        gap={3}
        pt={3}
        onSubmit={(event) => {
          event.preventDefault()
          ask(question)
        }}
      >
        {suggestions.length > 0 ? (
          <Wrap
            gap={2}
            // biome-ignore lint/a11y/useSemanticElements: a fieldset's own layout (min-width) keeps long suggestions from wrapping
            role="group"
            aria-label={t.suggestionsLabel}
          >
            {suggestions.map((one) => (
              <Button
                key={one}
                type="button"
                variant="secondary"
                size="sm"
                h="auto"
                py={1.5}
                whiteSpace="normal"
                textAlign="start"
                onClick={() => {
                  // The button goes with the press: the chat takes the focus.
                  logRef.current?.focus({ preventScroll: true })
                  ask(one)
                }}
              >
                {one}
              </Button>
            ))}
          </Wrap>
        ) : null}
        {chat.failure ? (
          <Text role="alert" fontSize="sm" color="status.danger.fg">
            {errorMessage(chat.failure, t.failed)}
          </Text>
        ) : null}
        <HStack align="flex-end" gap={2}>
          <Textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
              if (event.key !== 'Enter' || event.shiftKey || isComposing(event))
                return
              // On a phone Enter makes a line, as in Messages.
              if (window.matchMedia(FINGER_MQ).matches) return
              event.preventDefault()
              ask(question)
            }}
            rows={1}
            maxLength={ASK_AI_QUESTION_MAX}
            resize="none"
            minH="44px"
            maxH="120px"
            autoresize
            {...messageBoxField}
            placeholder={t.placeholder}
            aria-label={t.questionLabel}
          />
          <Button type="submit" loading={waiting} disabled={!question.trim()}>
            {t.ask}
          </Button>
        </HStack>
        <Text fontSize="xs" color="text.muted" lineHeight="short">
          {t.privacy[about]}{' '}
          <Link href="/privacy" target="_blank" fontSize="xs">
            {t.privacyLink}
          </Link>
        </Text>
      </DrawerBar>
    </Drawer>
  )
}
