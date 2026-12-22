import { describe, expect, it } from 'vitest'

import {
  STORY_WORKER_ID,
  storyTaskDetail,
  storyTaskQuote,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'

import { reviewedFirstName } from './reviewedFirstName'

const quote = (name: string | null) =>
  storyTaskQuote({
    id: 'quote-1',
    worker: {
      id: STORY_WORKER_ID,
      profile: { name, avatarUrl: null },
      worker: null,
    },
  } as Parameters<typeof storyTaskQuote>[0])
const order = { quoteId: 'quote-1' }

describe('who the review is about', () => {
  it('the customer reviews the worker whose quote was booked', () => {
    const task = storyTaskDetail({ quotes: [quote('Jordan Lee')] })
    expect(reviewedFirstName(task, order, true)).toBe('Jordan')
  })

  it('the worker reviews the customer', () => {
    const task = storyTaskDetail()
    const first = task.poster?.profile?.name?.split(' ')[0]
    expect(first).toBeTruthy()
    expect(reviewedFirstName(task, order, false)).toBe(first)
  })

  it('a one-word name is used whole', () => {
    const task = storyTaskDetail({ quotes: [quote(' 陳大文 ')] })
    expect(reviewedFirstName(task, order, true)).toBe('陳大文')
  })

  it('has no name for a deleted account, an empty name or a missing quote', () => {
    for (const quotes of [[quote('Deleted user')], [quote(null)], []]) {
      const task = storyTaskDetail({ quotes })
      expect(reviewedFirstName(task, order, true)).toBeNull()
    }
  })
})
