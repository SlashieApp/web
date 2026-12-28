'use client'

import type { AskAiTurn } from '@codegen/schema'
import { UserLanguage } from '@codegen/schema'
import { useRef, useState } from 'react'

import { useLocale } from '@/i18n/LocaleProvider'

import {
  type AskAiChat,
  type AskAiDraft,
  type AskAiReply,
  EMPTY_ASK_AI_CHAT,
  askAiHistory,
} from './askAiChat'

type Used = { round: number; undo: () => void }

export type AskAiState = {
  chat: AskAiChat
  open: boolean
  setOpen: (open: boolean) => void
  question: string
  setQuestion: (question: string) => void
  ask: (question: string) => void
  /** Puts a draft where it belongs. Nothing is posted or sent. */
  applyDraft: (round: number, draft: AskAiDraft) => void
  undoDraft: (field: AskAiDraft['field']) => void
  isApplied: (round: number, field: AskAiDraft['field']) => boolean
}

/**
 * One Ask AI chat (FE-769). It lives in the screen, not in the panel, so it is
 * still there when the panel opens again, and it goes with the page: neither
 * the API nor this browser keeps it.
 */
export function useAskAi({
  answer,
  apply,
}: {
  answer: (
    question: string,
    history: AskAiTurn[],
    language: UserLanguage,
  ) => Promise<AskAiReply>
  /** Puts a draft in its field. Gives back how to undo that, if it can be. */
  apply: (draft: AskAiDraft) => (() => void) | null
}): AskAiState {
  const locale = useLocale()
  const [chat, setChat] = useState(EMPTY_ASK_AI_CHAT)
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [used, setUsed] = useState<Partial<Record<AskAiDraft['field'], Used>>>(
    {},
  )
  const asking = useRef(false)

  const ask = async (words: string) => {
    const asked = words.trim()
    if (!asked || asking.current) return
    asking.current = true
    // A tapped suggestion leaves what is being typed alone.
    setQuestion((typed) => (typed.trim() === asked ? '' : typed))
    setChat((now) => ({ ...now, pending: asked, failure: null }))
    try {
      const reply = await answer(
        asked,
        askAiHistory(chat.rounds),
        locale === 'zh-hk' ? UserLanguage.ZhTw : UserLanguage.En,
      )
      setChat((now) => ({
        rounds: [
          ...now.rounds,
          { id: now.rounds.length + 1, question: asked, reply },
        ],
        pending: null,
        failure: null,
      }))
    } catch (failure) {
      setChat((now) => ({ ...now, pending: null, failure }))
      setQuestion((typed) => (typed.trim() ? typed : asked))
    } finally {
      asking.current = false
    }
  }

  return {
    chat,
    open,
    setOpen,
    question,
    setQuestion,
    ask: (words) => void ask(words),
    applyDraft: (round, draft) => {
      const undo = apply(draft)
      if (!undo) return
      setUsed((now) => ({ ...now, [draft.field]: { round, undo } }))
    },
    undoDraft: (field) => {
      used[field]?.undo()
      setUsed((now) => ({ ...now, [field]: undefined }))
    },
    isApplied: (round, field) => used[field]?.round === round,
  }
}
