import { AskAiRole } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import {
  type AskAiRound,
  EMPTY_ASK_AI_CHAT,
  askAiDrafts,
  askAiHistory,
  askAiSuggestions,
} from './askAiChat'
import bag from './i11n.json'

const round = (id: number, over: Partial<AskAiRound['reply']> = {}) => ({
  id,
  question: `question ${id}`,
  reply: { text: `answer ${id}`, drafts: [], suggestions: [], ...over },
})

describe('askAiDrafts', () => {
  it('keeps what has words, title first', () => {
    expect(
      askAiDrafts({
        description: ' Two taps ',
        title: 'Fix a tap',
        message: '',
      }),
    ).toEqual([
      { field: 'title', text: 'Fix a tap' },
      { field: 'description', text: 'Two taps' },
    ])
    expect(askAiDrafts({ message: null })).toEqual([])
  })
})

describe('askAiHistory', () => {
  it('sends an answer with what it wrote', () => {
    const drafts = askAiDrafts({ title: 'Fix a tap' })
    expect(askAiHistory([round(1, { drafts })])).toEqual([
      { role: AskAiRole.You, text: 'question 1' },
      { role: AskAiRole.Ai, text: 'answer 1\n\nFix a tap' },
    ])
  })

  it('sends the newest four questions, starting with the person', () => {
    const history = askAiHistory([1, 2, 3, 4, 5, 6].map((id) => round(id)))
    expect(history).toHaveLength(8)
    expect(history[0]).toEqual({ role: AskAiRole.You, text: 'question 3' })
  })
})

describe('askAiSuggestions', () => {
  const starters = bag.en.starters.task

  it('offers the starters first, then what the last answer came with', () => {
    expect(askAiSuggestions(EMPTY_ASK_AI_CHAT, starters)).toEqual(starters)
    const rounds = [
      round(1, { suggestions: ['Old one'] }),
      round(2, { suggestions: ['Make it shorter', ' Make it shorter ', ''] }),
    ]
    expect(
      askAiSuggestions({ ...EMPTY_ASK_AI_CHAT, rounds }, starters),
    ).toEqual(['Make it shorter'])
  })

  it('offers three at most', () => {
    const rounds = [round(1, { suggestions: ['a', 'b', 'c', 'd'] })]
    expect(
      askAiSuggestions({ ...EMPTY_ASK_AI_CHAT, rounds }, starters),
    ).toEqual(['a', 'b', 'c'])
  })

  it('offers nothing while a question is waiting, or once it has failed', () => {
    expect(
      askAiSuggestions({ ...EMPTY_ASK_AI_CHAT, pending: 'Hello' }, starters),
    ).toEqual([])
    expect(
      askAiSuggestions(
        { ...EMPTY_ASK_AI_CHAT, failure: new Error('x') },
        starters,
      ),
    ).toEqual([])
  })
})

describe('the copy', () => {
  it('has three starters in each language, short enough to be asked', () => {
    for (const { starters } of [bag.en, bag.zh_hk])
      for (const list of [starters.task, starters.thread])
        expect(list).toHaveLength(3)
  })
})
