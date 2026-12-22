import { describe, expect, it } from 'vitest'

import { type ReviewViewInput, getReviewView } from './getReviewView'

/** The customer, on a job whose invoice is paid, with no review yet. */
const base: ReviewViewInput = {
  loading: false,
  isAuthenticated: true,
  loadFailed: false,
  isParty: true,
  review: 'none',
  frozenBy: null,
  isCancelled: false,
  reviewsOpen: true,
  canSubmit: true,
}
const view = (changes: Partial<ReviewViewInput>) =>
  getReviewView({ ...base, ...changes })

describe('what the review page shows', () => {
  it('the customer or the worker on a finished job gets the form', () => {
    expect(view({})).toBe('newReview')
  })

  it('waits while the task, the account or the review is loading', () => {
    expect(view({ loading: true })).toBe('loading')
    expect(view({ loading: true, isAuthenticated: false })).toBe('loading')
  })

  it('asks a signed-out visitor to log in, whatever the job is doing', () => {
    expect(view({ isAuthenticated: false, isParty: false })).toBe('guest')
    expect(view({ isAuthenticated: false, reviewsOpen: false })).toBe('guest')
  })

  it('offers to try again when the task or the review could not be loaded', () => {
    expect(view({ loadFailed: true })).toBe('loadFailed')
    // Without the task it can't know whose job it is.
    expect(view({ loadFailed: true, isParty: false })).toBe('loadFailed')
  })

  it('turns away someone who was not on the job', () => {
    expect(view({ isParty: false, reviewsOpen: false })).toBe('notParty')
  })

  it('opens their review again within its 48 hours', () => {
    expect(view({ review: 'editable', canSubmit: false })).toBe('editReview')
  })

  it('shows their review, read only, once the 48 hours are over', () => {
    expect(view({ review: 'locked', canSubmit: false })).toBe('locked')
    // A suspension does not hide what they wrote.
    expect(view({ review: 'locked', frozenBy: 'counterparty' })).toBe('locked')
  })

  it('says why nothing can be sent while the task is suspended', () => {
    expect(view({ frozenBy: 'task', canSubmit: false })).toBe('taskSuspended')
    expect(view({ frozenBy: 'task', review: 'editable' })).toBe('taskSuspended')
  })

  it("says why nothing can be sent while the other person's account is suspended", () => {
    expect(view({ frozenBy: 'counterparty', canSubmit: false })).toBe(
      'counterpartySuspended',
    )
  })

  it('says the job is not finished until the invoice is paid or disputed', () => {
    expect(view({ reviewsOpen: false, canSubmit: false })).toBe('notFinished')
  })

  it('says a cancelled booking has nothing to review', () => {
    expect(
      view({ isCancelled: true, reviewsOpen: false, canSubmit: false }),
    ).toBe('cancelled')
  })

  it('keeps reviews open on a disputed job that was cancelled later', () => {
    expect(view({ isCancelled: true })).toBe('newReview')
  })

  it('never shows a form the API would refuse', () => {
    expect(view({ canSubmit: false })).toBe('cannotReview')
  })
})
