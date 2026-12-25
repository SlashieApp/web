import { describe, expect, it } from 'vitest'

import bag from '@/ui/ReportDialog/i11n.json'
import { REPORT_REASON_VALUES } from '@/ui/ReportDialog/reportFormSchema'

import {
  REPORT_ERROR_CODE,
  getReportErrorMessage,
  getReportRetryAfterSeconds,
  reportReturnPath,
  reportTargetType,
  toReportReason,
} from './createReport'

function gqlError(code: string, extensions?: Record<string, unknown>): unknown {
  return {
    graphQLErrors: [
      {
        message: code,
        extensions: { code, ...extensions },
      },
    ],
  }
}

const copy = {
  alreadyReported: 'Again in {time}.',
  rateLimited: 'Wait {time}.',
  rateLimitedGeneric: 'Wait a bit.',
  selfNotAllowed: 'Not your own.',
  targetNotFound: 'Gone.',
  loginRequired: 'Log in.',
  errorFallback: 'Failed.',
}

describe('createReport helpers', () => {
  it('maps UI kinds to BE target types', () => {
    expect(reportTargetType('task')).toBe('TASK')
    expect(reportTargetType('worker')).toBe('WORKER')
    expect(reportTargetType('user')).toBe('USER')
    expect(reportTargetType('review')).toBe('REVIEW')
  })

  it('keeps reason values aligned with the BE enum', () => {
    expect([...REPORT_REASON_VALUES]).toEqual([
      'SPAM',
      'HARASSMENT',
      'ILLEGAL_OR_PROHIBITED',
      'SCAM',
      'OTHER',
    ])
    expect(toReportReason('ILLEGAL_OR_PROHIBITED')).toBe(
      'ILLEGAL_OR_PROHIBITED',
    )
  })

  it('appends report=1 and the target id on the return path', () => {
    expect(reportReturnPath('abc', 'https://slashie.app/tasks/abc')).toBe(
      '/tasks/abc?report=1&reportTarget=abc',
    )
    expect(reportReturnPath('w1', 'https://slashie.app/workers/w1?x=1')).toBe(
      '/workers/w1?x=1&report=1&reportTarget=w1',
    )
  })

  it('maps rate-limit, self-report, and missing-target errors', () => {
    expect(
      getReportErrorMessage(
        gqlError(REPORT_ERROR_CODE.RATE_LIMITED, { retryAfterSeconds: 12.2 }),
        copy,
        'en',
      ),
    ).toBe('Wait 13 seconds.')
    expect(
      getReportErrorMessage(
        gqlError(REPORT_ERROR_CODE.RATE_LIMITED),
        copy,
        'en',
      ),
    ).toBe('Wait a bit.')
    expect(
      getReportErrorMessage(
        gqlError(REPORT_ERROR_CODE.SELF_NOT_ALLOWED),
        copy,
        'en',
      ),
    ).toBe('Not your own.')
    expect(
      getReportErrorMessage(
        gqlError(REPORT_ERROR_CODE.TARGET_NOT_FOUND),
        copy,
        'en',
      ),
    ).toBe('Gone.')
    expect(getReportErrorMessage(gqlError('UNAUTHENTICATED'), copy, 'en')).toBe(
      'Log in.',
    )
    expect(getReportRetryAfterSeconds(gqlError('OTHER'))).toBeNull()
  })

  it('says a long wait in hours, in the reader’s language', () => {
    const error = gqlError(REPORT_ERROR_CODE.RATE_LIMITED, {
      retryAfterSeconds: 86307,
    })
    expect(getReportErrorMessage(error, bag.en, 'en')).toBe(
      'You’ve sent too many reports. Try again in 24 hours.',
    )
    expect(getReportErrorMessage(error, bag.zh_hk, 'zh-hk')).toBe(
      '舉報次數過多。請在 24 小時後再試。',
    )
  })

  it('says a second report of the same thing is one, not one too many (FE-764)', () => {
    const again = (extensions: Record<string, unknown>) =>
      gqlError(REPORT_ERROR_CODE.RATE_LIMITED, extensions)
    const error = again({
      reason: 'ALREADY_REPORTED',
      retryAfterSeconds: 86307,
    })
    expect(getReportErrorMessage(error, bag.en, 'en')).toBe(
      'You’ve already reported this. You can report it again in 24 hours.',
    )
    expect(getReportErrorMessage(error, bag.zh_hk, 'zh-hk')).toBe(
      '你已舉報過，24 小時後可以再舉報。',
    )
    expect(
      getReportErrorMessage(
        again({ reason: 'TOO_MANY_REPORTS', retryAfterSeconds: 1800 }),
        bag.en,
        'en',
      ),
    ).toBe('You’ve sent too many reports. Try again in 30 minutes.')
    // No time to say: the words without one.
    expect(
      getReportErrorMessage(again({ reason: 'ALREADY_REPORTED' }), copy, 'en'),
    ).toBe('Wait a bit.')
  })
})
