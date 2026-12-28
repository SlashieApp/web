import { AskAiRole, type AskAiTurn } from '@codegen/schema'

/** As long as a question can be (`ASK_AI_QUESTION_TOO_LONG`). */
export const ASK_AI_QUESTION_MAX = 1000

/** The API reads the newest 8 turns: four questions and their answers. */
const HISTORY_ROUNDS = 4
const SUGGESTIONS_MAX = 3

/** Something it wrote that can go in the form or the message box. */
export type AskAiDraft = {
  field: 'title' | 'description' | 'message'
  text: string
}

export type AskAiReply = {
  text: string
  drafts: AskAiDraft[]
  suggestions: string[]
}

export type AskAiRound = { id: number; question: string; reply: AskAiReply }

export type AskAiChat = {
  rounds: readonly AskAiRound[]
  /** The question that is waiting for its answer. */
  pending: string | null
  /** Why the last question has no answer. The question is back in the box. */
  failure: unknown
}

export const EMPTY_ASK_AI_CHAT: AskAiChat = {
  rounds: [],
  pending: null,
  failure: null,
}

/** The drafts that have words, in the order they are shown. */
export function askAiDrafts(
  fields: Partial<Record<AskAiDraft['field'], string | null>>,
): AskAiDraft[] {
  return (['title', 'description', 'message'] as const).flatMap((field) => {
    const text = fields[field]?.trim()
    return text ? [{ field, text }] : []
  })
}

/** What was said before, with what it wrote, so "make it shorter" works. */
export function askAiHistory(rounds: readonly AskAiRound[]): AskAiTurn[] {
  return rounds.slice(-HISTORY_ROUNDS).flatMap(({ question, reply }) => [
    { role: AskAiRole.You, text: question },
    {
      role: AskAiRole.Ai,
      text: [reply.text, ...reply.drafts.map((draft) => draft.text)].join(
        '\n\n',
      ),
    },
  ])
}

/**
 * What to offer to ask next: the starters in an empty chat, then what the last
 * answer came with. Nothing while a question is waiting or has just failed.
 */
export function askAiSuggestions(
  chat: AskAiChat,
  starters: readonly string[],
): string[] {
  if (chat.pending !== null || chat.failure) return []
  const offered = chat.rounds.at(-1)?.reply.suggestions ?? starters
  const clean = offered.map((one) => one.trim()).filter(Boolean)
  return [...new Set(clean)].slice(0, SUGGESTIONS_MAX)
}
