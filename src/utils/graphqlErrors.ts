'use client'

import apiErrors from './apiErrors/i11n.json'

type GraphQLErrorLike = {
  message?: string
  extensions?: {
    code?: string
    reason?: unknown
    missing?: unknown
    retryAfterSeconds?: unknown
    retryAfter?: unknown
  }
}

export const WORKER_QUOTE_LIMIT_ERROR_CODE =
  'WORKER_QUOTE_LIMIT_REACHED' as const

export const ACCOUNT_DISABLED_ERROR_CODE = 'ACCOUNT_DISABLED' as const
export const ACCOUNT_DELETION_SCHEDULED_ERROR_CODE =
  'ACCOUNT_DELETION_SCHEDULED' as const
export const ACCOUNT_DELETED_ERROR_CODE = 'ACCOUNT_DELETED' as const

function normaliseMessage(message: string) {
  return message.trim().toUpperCase()
}

/** An API error code rather than words: the API throws plain codes (FE-512). */
const CODE_PATTERN = /^[A-Z][A-Z0-9_]+$/

export function pickGraphQLError(error: unknown): GraphQLErrorLike | null {
  if (!error || typeof error !== 'object') return null
  const candidate = error as {
    errors?: unknown
    graphQLErrors?: unknown
  }
  const fromErrors = Array.isArray(candidate.errors)
    ? (candidate.errors[0] as GraphQLErrorLike | undefined)
    : undefined
  if (fromErrors?.message || fromErrors?.extensions?.code) return fromErrors
  const fromGraphQLErrors = Array.isArray(candidate.graphQLErrors)
    ? (candidate.graphQLErrors[0] as GraphQLErrorLike | undefined)
    : undefined
  if (fromGraphQLErrors?.message || fromGraphQLErrors?.extensions?.code)
    return fromGraphQLErrors
  return null
}

export function isUnauthenticatedError(error: unknown) {
  const graphQLError = pickGraphQLError(error)
  if (graphQLError?.extensions?.code === 'UNAUTHENTICATED') return true
  if (!graphQLError?.message) return false
  return normaliseMessage(graphQLError.message) === 'UNAUTHENTICATED'
}

export function isWorkerQuoteLimitError(error: unknown) {
  const graphQLError = pickGraphQLError(error)
  if (graphQLError?.extensions?.code === WORKER_QUOTE_LIMIT_ERROR_CODE)
    return true
  if (!graphQLError?.message) return false
  return (
    normaliseMessage(graphQLError.message) === WORKER_QUOTE_LIMIT_ERROR_CODE
  )
}

export function isAccountDisabledError(error: unknown) {
  const graphQLError = pickGraphQLError(error)
  if (graphQLError?.extensions?.code === ACCOUNT_DISABLED_ERROR_CODE)
    return true
  if (!graphQLError?.message) return false
  return normaliseMessage(graphQLError.message) === ACCOUNT_DISABLED_ERROR_CODE
}

/** The account is waiting for deletion: only `me` and `restoreAccount` work. */
export function isAccountDeletionScheduledError(error: unknown) {
  return getGraphQLErrorCode(error) === ACCOUNT_DELETION_SCHEDULED_ERROR_CODE
}

export function isAccountDeletedError(error: unknown) {
  return getGraphQLErrorCode(error) === ACCOUNT_DELETED_ERROR_CODE
}

/** The API rejected the session: drop it. Network or server trouble keeps it. */
export function isSessionEndedError(error: unknown) {
  return isUnauthenticatedError(error) || isAccountDeletedError(error)
}

/** Codes `finalizeTaskImage` and `finalizeAvatarUpload` send for a refused image. */
export const IMAGE_UPLOAD_ERROR_CODES = [
  'UPLOAD_NOT_FOUND',
  'IMAGE_TOO_LARGE',
  'UNSUPPORTED_IMAGE',
] as const

export type ImageUploadErrorCode = (typeof IMAGE_UPLOAD_ERROR_CODES)[number]

/** Why the API refused an uploaded image, or null for any other failure. */
export function imageUploadErrorCode(
  error: unknown,
): ImageUploadErrorCode | null {
  const code = getGraphQLErrorCode(error)
  return IMAGE_UPLOAD_ERROR_CODES.find((known) => known === code) ?? null
}

export function getGraphQLErrorCode(error: unknown): string | undefined {
  const graphQLError = pickGraphQLError(error)
  const rawCode = graphQLError?.extensions?.code
  const code = typeof rawCode === 'string' && rawCode.trim() ? rawCode : null
  // Apollo Server tags every plain `throw new Error('CODE')` as
  // INTERNAL_SERVER_ERROR, so the real code is the message.
  if (code && code !== 'INTERNAL_SERVER_ERROR') return code
  if (graphQLError?.message) {
    const normalised = normaliseMessage(graphQLError.message)
    if (
      normalised in apiErrors.en ||
      CODE_PATTERN.test(graphQLError.message.trim())
    ) {
      return normalised
    }
  }
  return code ?? undefined
}

/**
 * The request never got an answer to read: no connection (every browser's
 * `fetch` throws a `TypeError`, in its own words), or a server or proxy page
 * instead of the API's reply (Apollo's `ServerError` and `ServerParseError`).
 */
export function isConnectionError(error: unknown) {
  if (error instanceof TypeError) return true
  return (
    error instanceof Error &&
    (error.name === 'ServerError' || error.name === 'ServerParseError')
  )
}

/**
 * The words for a failed request, in the reader's language: `words` holds a
 * line for each API code (`useApiErrorMessage` passes them), and anything else
 * takes the screen's own `fallback`. The API's sentence, a bare code and the
 * browser's "Failed to fetch" are never shown (FE-679, FE-512).
 */
export function getFriendlyErrorMessage(
  error: unknown,
  words: Record<string, string>,
  fallback: string,
) {
  const code = getGraphQLErrorCode(error)
  return (code && words[code]) || fallback
}
