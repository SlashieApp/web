import { describe, expect, it } from 'vitest'

import {
  type ProfileChecksSettings,
  type ProfileChecksVerification,
  getProfileChecks,
} from './workerChecks'

const settings = (
  over: Partial<ProfileChecksSettings> = {},
): ProfileChecksSettings => ({
  gateEnabled: false,
  storageAvailable: true,
  identityProviderAvailable: false,
  ...over,
})

const verification = (
  over: {
    identity?: Partial<ProfileChecksVerification['identity']>
    rightToWork?: Partial<ProfileChecksVerification['rightToWork']>
    taxDetails?: Partial<ProfileChecksVerification['taxDetails']>
  } = {},
): ProfileChecksVerification => ({
  identity: {
    status: 'NOT_STARTED',
    providerAvailable: false,
    ...over.identity,
  },
  rightToWork: {
    status: 'NOT_STARTED',
    method: null,
    pendingMethod: null,
    expiresAt: null,
    recheckDue: false,
    renewalPending: false,
    passportAvailable: false,
    ...over.rightToWork,
  },
  taxDetails: { complete: false, ...over.taxDetails },
})

const checksFor = (
  v: ProfileChecksVerification,
  s: ProfileChecksSettings = settings(),
) => getProfileChecks({ finishedSetup: true, settings: s, verification: v })

describe('getProfileChecks', () => {
  it('shows nothing before setup is finished, or without data', () => {
    expect(
      getProfileChecks({
        finishedSetup: false,
        settings: settings(),
        verification: verification(),
      }),
    ).toBeNull()
    expect(
      getProfileChecks({
        finishedSetup: true,
        settings: null,
        verification: verification(),
      }),
    ).toBeNull()
    expect(
      getProfileChecks({
        finishedSetup: true,
        settings: settings(),
        verification: null,
      }),
    ).toBeNull()
  })

  it('shows nothing while the API cannot take the checks', () => {
    expect(
      checksFor(verification(), settings({ storageAvailable: false })),
    ).toBeNull()
  })

  it('shows once the gate is on, even without storage', () => {
    expect(
      checksFor(
        verification(),
        settings({ storageAvailable: false, gateEnabled: true }),
      ),
    ).not.toBeNull()
  })

  it('starts with ID coming soon and two checks to finish', () => {
    const checks = checksFor(verification())
    expect(checks?.identity).toMatchObject({
      state: 'comingSoon',
      tone: 'neutral',
    })
    expect(checks?.rightToWork).toMatchObject({
      state: 'notStarted',
      explain: false,
      expiresAt: null,
    })
    expect(checks?.taxDetails.state).toBe('notStarted')
    expect(checks?.action).toBe('finish')
  })

  it('has nothing for the worker to do while a code is being checked', () => {
    const checks = checksFor(
      verification({
        rightToWork: { status: 'PENDING' },
        taxDetails: { complete: true },
      }),
    )
    expect(checks?.rightToWork).toMatchObject({
      state: 'pending',
      tone: 'info',
    })
    expect(checks?.taxDetails).toMatchObject({
      state: 'complete',
      tone: 'success',
    })
    expect(checks?.action).toBe('view')
  })

  it('shows the end date of a time-limited right', () => {
    const checks = checksFor(
      verification({
        rightToWork: { status: 'VERIFIED', expiresAt: '2027-03-04T00:00:00Z' },
        taxDetails: { complete: true },
      }),
    )
    expect(checks?.rightToWork).toMatchObject({
      state: 'verified',
      explain: false,
      expiresAt: '2027-03-04T00:00:00Z',
    })
    expect(checks?.action).toBe('view')
  })

  it('asks for a new code when a recheck is due', () => {
    const checks = checksFor(
      verification({
        rightToWork: {
          status: 'VERIFIED',
          recheckDue: true,
          expiresAt: '2027-03-04T00:00:00Z',
        },
        taxDetails: { complete: true },
      }),
    )
    expect(checks?.rightToWork).toMatchObject({
      state: 'recheckDue',
      tone: 'warning',
      explain: true,
      expiresAt: '2027-03-04T00:00:00Z',
    })
    expect(checks?.action).toBe('finish')
  })

  it('waits once the new code is sent', () => {
    const checks = checksFor(
      verification({
        rightToWork: {
          status: 'VERIFIED',
          recheckDue: true,
          renewalPending: true,
        },
        taxDetails: { complete: true },
      }),
    )
    expect(checks?.rightToWork).toMatchObject({
      state: 'renewalPending',
      explain: false,
    })
    expect(checks?.action).toBe('view')
  })

  it.each([
    ['FAILED', 'failed'],
    ['EXPIRED', 'expired'],
  ])('asks for a new code when the check is %s', (status, state) => {
    const checks = checksFor(
      verification({
        rightToWork: { status },
        taxDetails: { complete: true },
      }),
    )
    expect(checks?.rightToWork).toMatchObject({
      state,
      tone: 'danger',
      explain: true,
    })
    expect(checks?.action).toBe('finish')
  })

  it('says who gets in touch while a passport check waits (BE-174)', () => {
    const checks = checksFor(
      verification({
        rightToWork: { status: 'PENDING', pendingMethod: 'MANUAL_PASSPORT' },
        taxDetails: { complete: true },
      }),
    )
    expect(checks?.rightToWork).toMatchObject({
      state: 'passportPending',
      tone: 'info',
      explain: true,
    })
    // Nothing for the worker to do: it is with us.
    expect(checks?.action).toBe('view')
  })

  it('keeps the end date while a passport check for a renewal waits', () => {
    const checks = checksFor(
      verification({
        rightToWork: {
          status: 'VERIFIED',
          recheckDue: true,
          renewalPending: true,
          pendingMethod: 'MANUAL_PASSPORT',
          expiresAt: '2027-03-04T00:00:00Z',
        },
        taxDetails: { complete: true },
      }),
    )
    expect(checks?.rightToWork).toMatchObject({
      state: 'passportRenewalPending',
      explain: true,
      expiresAt: '2027-03-04T00:00:00Z',
    })
    expect(checks?.action).toBe('view')
  })

  it('asks the worker to try again when a passport check did not pass', () => {
    const checks = checksFor(
      verification({
        rightToWork: { status: 'FAILED', method: 'MANUAL_PASSPORT' },
        taxDetails: { complete: true },
      }),
    )
    expect(checks?.rightToWork).toMatchObject({
      state: 'passportFailed',
      tone: 'danger',
      explain: true,
    })
    expect(checks?.action).toBe('finish')
  })

  it('says whether the passport check is offered, so its words can follow', () => {
    const offered = (over: Partial<ProfileChecksVerification['rightToWork']>) =>
      checksFor(verification({ rightToWork: over }))?.rightToWork
        .passportOffered
    expect(offered({})).toBe(false)
    expect(offered({ passportAvailable: true })).toBe(true)
    expect(
      offered({ status: 'PENDING', pendingMethod: 'MANUAL_PASSPORT' }),
    ).toBe(true)
    expect(offered({ status: 'FAILED', method: 'MANUAL_PASSPORT' })).toBe(false)
  })

  it('opens the ID check only when a provider is connected', () => {
    const done = {
      rightToWork: { status: 'VERIFIED' },
      taxDetails: { complete: true },
    }
    expect(checksFor(verification(done))?.action).toBe('view')
    const open = checksFor(
      verification({ ...done, identity: { providerAvailable: true } }),
      settings({ identityProviderAvailable: true }),
    )
    expect(open?.identity.state).toBe('notStarted')
    expect(open?.action).toBe('finish')
    // A failed ID check waits for us, not the worker.
    expect(
      checksFor(verification({ ...done, identity: { status: 'FAILED' } }))
        ?.action,
    ).toBe('view')
  })
})
