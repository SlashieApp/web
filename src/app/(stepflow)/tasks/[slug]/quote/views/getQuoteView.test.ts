import { describe, expect, it } from 'vitest'

import { type QuoteViewInput, getQuoteView } from './getQuoteView'

type Changes = Partial<Omit<QuoteViewInput, 'permissions'>> & {
  permissions?: Partial<QuoteViewInput['permissions']>
}

/** A worker with everything in place, on an open task they have not quoted. */
function view({ permissions, ...rest }: Changes = {}) {
  return getQuoteView({
    task: 'ready',
    loadFailed: false,
    isAuthenticated: true,
    accountLoading: false,
    emailVerified: true,
    quoteAccepted: false,
    quoteLimitReached: false,
    ...rest,
    permissions: {
      isOwner: false,
      isOpen: true,
      isSuspended: false,
      hasWorkerProfile: true,
      hasPendingQuote: false,
      canSubmitQuote: true,
      ...permissions,
    },
  })
}

const GUEST: Changes = {
  isAuthenticated: false,
  emailVerified: false,
  permissions: { hasWorkerProfile: false, canSubmitQuote: false },
}

describe('what the quote page shows', () => {
  it('a worker who has not quoted yet gets the form', () => {
    expect(view()).toBe('newQuote')
  })

  it('a worker with a quote waiting gets it back to change', () => {
    expect(view({ permissions: { hasPendingQuote: true } })).toBe('editQuote')
  })

  it('someone signed in waits for their account, not for a wrong answer', () => {
    expect(view({ accountLoading: true })).toBe('loading')
    expect(view({ accountLoading: true, permissions: { isOwner: true } })).toBe(
      'loading',
    )
  })

  it('a visitor is asked to log in, and never waits', () => {
    expect(view(GUEST)).toBe('guest')
    expect(view({ ...GUEST, accountLoading: true })).toBe('guest')
  })

  it('the customer is told it is their own task', () => {
    expect(
      view({ permissions: { isOwner: true, canSubmitQuote: false } }),
    ).toBe('owner')
  })

  it('a worker whose quote was accepted is sent to the task', () => {
    expect(
      view({
        quoteAccepted: true,
        permissions: { isOpen: false, canSubmitQuote: false },
      }),
    ).toBe('accepted')
  })
})

describe('a page that could not load says that, and nothing it does not know', () => {
  it('not that a worker has no profile, when their account did not come', () => {
    expect(
      view({
        loadFailed: true,
        permissions: { hasWorkerProfile: false, canSubmitQuote: false },
      }),
    ).toBe('loadFailed')
  })

  it('to a visitor too', () => {
    expect(view({ ...GUEST, loadFailed: true })).toBe('loadFailed')
  })

  it('the task is only missing once the API has said so', () => {
    expect(view({ ...GUEST, task: 'loading' })).toBe('loading')
    expect(view({ task: 'missing', accountLoading: true })).toBe('loading')
    expect(view({ task: 'missing' })).toBe('notFound')
    expect(view({ ...GUEST, task: 'missing' })).toBe('notFound')
  })
})

describe('a task that takes no quotes says so before asking for anything', () => {
  const closed = { isOpen: false, canSubmitQuote: false }

  it('to a visitor, who is not asked to log in for nothing', () => {
    expect(
      view({ ...GUEST, permissions: { ...GUEST.permissions, ...closed } }),
    ).toBe('closed')
  })

  it('to a worker with checks still to do', () => {
    expect(view({ emailVerified: false, permissions: closed })).toBe('closed')
    expect(view({ permissions: { ...closed, hasWorkerProfile: false } })).toBe(
      'closed',
    )
    expect(view({ quoteLimitReached: true, permissions: closed })).toBe(
      'closed',
    )
  })

  it('when the task is suspended', () => {
    expect(
      view({
        emailVerified: false,
        permissions: { isSuspended: true, canSubmitQuote: false },
      }),
    ).toBe('cannotSend')
  })
})

describe('the checks come one at a time, in the order they can be done', () => {
  const allLeft: Changes = {
    emailVerified: false,
    quoteLimitReached: true,
    permissions: { hasWorkerProfile: false, canSubmitQuote: false },
  }

  it('the email first', () => {
    expect(view(allLeft)).toBe('verifyEmail')
  })

  it('then the worker profile, before anyone is asked to pay', () => {
    expect(view({ ...allLeft, emailVerified: true })).toBe('workerProfile')
  })

  it('then this month’s free quotes', () => {
    expect(view({ quoteLimitReached: true })).toBe('limitReached')
  })

  it('a quote already sent can be changed with no free quotes left', () => {
    expect(
      view({ quoteLimitReached: true, permissions: { hasPendingQuote: true } }),
    ).toBe('editQuote')
  })

  it('an open task that already has its worker takes no more quotes', () => {
    expect(view({ permissions: { canSubmitQuote: false } })).toBe('cannotSend')
    expect(
      view({ permissions: { hasPendingQuote: true, canSubmitQuote: false } }),
    ).toBe('cannotSend')
  })
})
