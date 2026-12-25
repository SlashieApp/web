import { describe, expect, it } from 'vitest'

import apiErrors from './apiErrors/i11n.json'
import {
  ACCOUNT_DISABLED_ERROR_CODE,
  getFriendlyErrorMessage,
  getGraphQLErrorCode,
  imageUploadErrorCode,
  isAccountDeletedError,
  isAccountDeletionScheduledError,
  isAccountDisabledError,
  isSessionEndedError,
} from './graphqlErrors'

/** The words an English reader gets. */
const friendly = (error: unknown, fallback: string) =>
  getFriendlyErrorMessage(error, apiErrors.en, fallback)

function gqlError(code: string): unknown {
  return {
    errors: [{ message: code, extensions: { code } }],
  }
}

describe('ACCOUNT_DISABLED', () => {
  it('maps to the suspension contact copy', () => {
    const error = gqlError(ACCOUNT_DISABLED_ERROR_CODE)
    expect(isAccountDisabledError(error)).toBe(true)
    expect(friendly(error, 'fallback')).toBe(
      'Your account has been suspended. Contact accounts@slashie.app.',
    )
  })
})

describe('plain resolver errors', () => {
  // What Apollo Server sends for `throw new Error('ORDER_CHANGED')`.
  const internal = (message: string): unknown => ({
    errors: [{ message, extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
  })

  it('reads the code from the message', () => {
    expect(getGraphQLErrorCode(internal('ORDER_CHANGED'))).toBe('ORDER_CHANGED')
    expect(friendly(internal('SLOT_IN_PAST'), 'fallback')).toBe(
      'That time has passed. Pick a later one.',
    )
  })

  it('reads the BE-76 and BE-79 codes', () => {
    expect(getGraphQLErrorCode(internal('INVALID_UNSUBSCRIBE_TOKEN'))).toBe(
      'INVALID_UNSUBSCRIBE_TOKEN',
    )
    expect(getGraphQLErrorCode(internal('TOO_MANY_CATEGORIES'))).toBe(
      'TOO_MANY_CATEGORIES',
    )
  })

  it('reads the FE-316 account, task and setup codes', () => {
    for (const code of [
      'LAST_LOGIN_METHOD',
      'PASSWORD_UNCHANGED',
      'PASSWORD_NOT_SET',
      'PASSWORD_ALREADY_SET',
      'LOGIN_METHOD_NOT_SUPPORTED',
      'APPLE_EMAIL_REQUIRED',
      'DATE_IN_PAST',
      'DATE_REQUIRED',
      'INVALID_DATE',
      'INVALID_INDEX',
      'FORBIDDEN_TASK_UPLOAD',
      'TAGLINE_TOO_LONG',
      'BIO_TOO_LONG',
      'TOO_MANY_SKILLS',
      'INVALID_SKILL',
      'YEARS_EXPERIENCE_INVALID',
      'TOO_MANY_PORTFOLIO_URLS',
      'INVALID_PORTFOLIO_URL',
      'WORKER_SETUP_INCOMPLETE',
    ]) {
      expect(getGraphQLErrorCode(internal(code))).toBe(code)
    }
  })

  it('keeps INTERNAL_SERVER_ERROR for unknown messages', () => {
    expect(getGraphQLErrorCode(internal('boom'))).toBe('INTERNAL_SERVER_ERROR')
  })
})

describe('image uploads (BE-83)', () => {
  it('reads why an image was refused, with copy for each', () => {
    for (const code of [
      'UPLOAD_NOT_FOUND',
      'IMAGE_TOO_LARGE',
      'UNSUPPORTED_IMAGE',
    ] as const) {
      expect(imageUploadErrorCode(gqlError(code))).toBe(code)
      expect(friendly(gqlError(code), 'fallback')).not.toBe(code)
    }
  })

  it('has no reason for any other failure', () => {
    expect(imageUploadErrorCode(gqlError('TASK_NOT_EDITABLE'))).toBeNull()
    expect(imageUploadErrorCode(new Error('Upload failed (403).'))).toBeNull()
  })
})

describe('account deletion (BE-74)', () => {
  const internal = (message: string): unknown => ({
    errors: [{ message, extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
  })

  it('spots the pending-deletion and deleted states', () => {
    expect(
      isAccountDeletionScheduledError(internal('ACCOUNT_DELETION_SCHEDULED')),
    ).toBe(true)
    expect(isAccountDeletedError(internal('ACCOUNT_DELETED'))).toBe(true)
    expect(isAccountDeletionScheduledError(internal('ACCOUNT_DELETED'))).toBe(
      false,
    )
  })

  it('has copy for the request errors', () => {
    expect(getGraphQLErrorCode(internal('REAUTH_REQUIRED'))).toBe(
      'REAUTH_REQUIRED',
    )
    expect(friendly(internal('ACCOUNT_HAS_LIVE_ORDERS'), 'fallback')).toBe(
      'You have an active booking. Finish or cancel it before deleting your account.',
    )
  })
})

describe('suspensions and reopening (BE-108)', () => {
  it('has copy for each code, read from the message too', () => {
    const copy = {
      TASK_SUSPENDED: 'This task is suspended, so it can’t be changed.',
      COUNTERPARTY_SUSPENDED:
        'The other person’s account is suspended, so this can’t be done right now.',
      TASK_ALREADY_OPEN: 'This task is already open.',
      TASK_NOT_REOPENABLE: 'This task can’t be reopened.',
      WORKER_NOT_SUSPENDED:
        'This booking can’t be reopened because the worker’s account is active.',
      TASK_CHANGED: 'This task just changed. Refresh and try again.',
    }
    for (const [code, text] of Object.entries(copy)) {
      expect(friendly(gqlError(code), 'fallback')).toBe(text)
      expect(
        getGraphQLErrorCode({
          errors: [
            { message: code, extensions: { code: 'INTERNAL_SERVER_ERROR' } },
          ],
        }),
      ).toBe(code)
    }
  })
})

describe('when a failed request ends the session', () => {
  it('ends it when the API rejects the token or the account is gone', () => {
    expect(isSessionEndedError(gqlError('UNAUTHENTICATED'))).toBe(true)
    expect(isSessionEndedError(gqlError('ACCOUNT_DELETED'))).toBe(true)
  })

  it('keeps it through network and server trouble', () => {
    expect(isSessionEndedError(new TypeError('Failed to fetch'))).toBe(false)
    expect(isSessionEndedError(gqlError('INTERNAL_SERVER_ERROR'))).toBe(false)
  })
})

describe('a code with no copy is never shown (FE-512)', () => {
  const internal = (message: string): unknown => ({
    errors: [{ message, extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
  })

  it('shows the fallback for an unknown code, however it arrives', () => {
    expect(friendly(internal('QUOTE_NOT_AVAILABLE'), 'fallback')).toBe(
      'fallback',
    )
    expect(friendly(gqlError('NO_COPY_FOR_THIS_CODE'), 'fallback')).toBe(
      'fallback',
    )
    expect(friendly(new Error('SOME_NEW_CODE'), 'fallback')).toBe('fallback')
  })

  it('reads a code the API has not told us about, from the message too', () => {
    expect(getGraphQLErrorCode(internal('SOME_NEW_CODE'))).toBe('SOME_NEW_CODE')
  })

  it("never shows the API's own sentence, in any language (FE-679)", () => {
    expect(friendly(internal('That task is no longer open.'), 'fallback')).toBe(
      'fallback',
    )
    expect(friendly(new Error('Login returned no session.'), 'fallback')).toBe(
      'fallback',
    )
  })

  it('still maps codes that have copy', () => {
    expect(friendly(internal('SLOT_IN_PAST'), 'fallback')).toBe(
      'That time has passed. Pick a later one.',
    )
  })
})

describe('a lost connection is said in our own words', () => {
  it("uses the fallback, never the browser's message", () => {
    for (const words of [
      'Failed to fetch',
      'Load failed',
      'NetworkError when attempting to fetch resource.',
    ]) {
      expect(friendly(new TypeError(words), 'Try again.')).toBe('Try again.')
    }
  })

  it('uses the fallback when a server page came back instead of an answer', () => {
    const serverError = new Error(
      'Response not successful: Received status code 502',
    )
    serverError.name = 'ServerError'
    expect(friendly(serverError, 'Try again.')).toBe('Try again.')
  })
})

describe('the words for API codes (FE-396)', () => {
  it('has the same codes in English and Chinese, and no empty line', () => {
    expect(Object.keys(apiErrors.zh_hk)).toEqual(Object.keys(apiErrors.en))
    for (const words of [apiErrors.en, apiErrors.zh_hk]) {
      expect(Object.values(words).filter((line) => !line.trim())).toEqual([])
    }
  })

  it('answers in the language it is given', () => {
    expect(
      getFriendlyErrorMessage(
        gqlError('EMAIL_NOT_VERIFIED'),
        apiErrors.zh_hk,
        'fallback',
      ),
    ).toBe('請先驗證電郵再繼續。')
  })

  it("lets a screen's own line win over the shared one", () => {
    const own = { ...apiErrors.en, REAUTH_REQUIRED: 'Log in again first.' }
    expect(
      getFriendlyErrorMessage(gqlError('REAUTH_REQUIRED'), own, 'fallback'),
    ).toBe('Log in again first.')
  })
})
