import { describe, expect, it } from 'vitest'

import { readTaskResponse } from './graphqlResponse'

const apiError = (code: string) => [{ message: code, extensions: { code } }]
const missing = { task: null, failed: false }
const unknown = { task: null, failed: true }

describe('the answer to a request for one task', () => {
  it('is the task', () => {
    const task = { id: 'task-1' }
    expect(readTaskResponse({ data: { task } })).toEqual({
      task,
      failed: false,
    })
  })

  it('is that there is none, when the API says so', () => {
    expect(readTaskResponse({ data: { task: null } })).toEqual(missing)
    expect(
      readTaskResponse({ data: { task: null }, errors: apiError('NOT_FOUND') }),
    ).toEqual(missing)
  })

  it('is unknown, not missing, when nothing came or it went wrong', () => {
    expect(readTaskResponse(null)).toEqual(unknown)
    expect(
      readTaskResponse({
        data: { task: null },
        errors: apiError('INTERNAL_SERVER_ERROR'),
      }),
    ).toEqual(unknown)
  })
})
