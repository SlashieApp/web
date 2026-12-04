import { describe, expect, it } from 'vitest'

import {
  getIdentityCheckView,
  getRightToWorkView,
  getTaxDetailsView,
  workerSetupScreens,
} from '../views'
import {
  NO_CHECK_SETTINGS,
  doneCheckSteps,
  isNiNumber,
  isShareCode,
  isUtr,
  passableCheckSteps,
  validateCheckScreen,
  workerSetupFlow,
} from './workerSetupChecks'
import { storyVerification } from './workerSetupChecks.fixtures'
import {
  isScreenUnlocked,
  nextScreen,
  previousScreen,
  resumeScreen,
  screenCount,
  screenNumber,
} from './workerSetupScreens'

const storing = { ...NO_CHECK_SETTINGS, storageAvailable: true }
const gateOn = { ...storing, gateEnabled: true }
const ALL = ['check.identity', 'check.rightToWork', 'check.taxDetails']
const PROFILE_STEPS = workerSetupScreens('profile')
  .slice(0, -1)
  .flatMap((view) => view.subSteps)

describe('which screens setup has (FE-643)', () => {
  const flow = (
    settings: typeof storing,
    isWorker = false,
    checksComplete = false,
    asked = false,
  ) => workerSetupFlow({ settings, isWorker, checksComplete, asked })

  it('stays at six screens until the API can store the checks', () => {
    expect(flow(NO_CHECK_SETTINGS)).toBe('profile')
    expect(screenCount('profile')).toBe(6)
  })

  it('has nine once it can, with the checks after Phone and before Review', () => {
    expect(flow(storing)).toBe('profileAndChecks')
    expect(flow(gateOn)).toBe('profileAndChecks')
    expect(
      workerSetupScreens('profileAndChecks').map((view) => view.screen),
    ).toEqual([
      'about',
      'work',
      'profile',
      'area',
      'phone',
      'identity',
      'rightToWork',
      'taxDetails',
      'review',
    ])
    expect(screenNumber('identity', 'profileAndChecks')).toBe(6)
    expect(nextScreen('phone', 'profileAndChecks')).toBe('identity')
    expect(nextScreen('phone')).toBe('review')
    expect(previousScreen('review', 'profileAndChecks')).toBe('taxDetails')
  })

  it('sends someone who is already a worker on, unless the gate needs a check or they ask', () => {
    expect(flow(NO_CHECK_SETTINGS, true)).toBe('none')
    expect(flow(NO_CHECK_SETTINGS, true, false, true)).toBe('none')
    expect(flow(storing, true)).toBe('none')
    expect(flow(storing, true, false, true)).toBe('checks')
    expect(flow(gateOn, true)).toBe('checks')
    expect(flow(gateOn, true, true)).toBe('none')
    expect(workerSetupScreens('checks').map((view) => view.screen)).toEqual([
      'identity',
      'rightToWork',
      'taxDetails',
    ])
    expect(nextScreen('taxDetails', 'checks')).toBeNull()
  })
})

describe('which checks are done, and which can be passed (FE-643)', () => {
  it('nothing is done for a new worker', () => {
    expect(doneCheckSteps(null)).toEqual([])
    expect(doneCheckSteps(storyVerification())).toEqual([])
  })

  it('a share code that is waiting counts as the worker having done their part', () => {
    expect(
      doneCheckSteps(storyVerification({ rightToWork: { status: 'PENDING' } })),
    ).toEqual(['check.rightToWork'])
    for (const status of ['FAILED', 'EXPIRED', 'NOT_STARTED'] as const) {
      expect(
        doneCheckSteps(storyVerification({ rightToWork: { status } })),
      ).toEqual([])
    }
  })

  it('all three done', () => {
    expect(
      doneCheckSteps(
        storyVerification({
          identity: { status: 'VERIFIED' },
          rightToWork: { status: 'VERIFIED' },
          taxDetails: { complete: true },
        }),
      ),
    ).toEqual(ALL)
  })

  it('gate off: every check can be passed, so setup can finish without them', () => {
    expect(passableCheckSteps(null, storing)).toEqual(ALL)
    const saved = new Set([
      ...PROFILE_STEPS,
      ...passableCheckSteps(null, storing),
    ])
    expect(resumeScreen(saved, 'profileAndChecks')).toBe('review')
  })

  it('gate on: right to work and tax details hold the worker; ID does not while no provider exists', () => {
    expect(passableCheckSteps(storyVerification(), gateOn)).toEqual([
      'check.identity',
    ])
    const saved = new Set([
      ...PROFILE_STEPS,
      ...passableCheckSteps(storyVerification(), gateOn),
    ])
    expect(resumeScreen(saved, 'profileAndChecks')).toBe('rightToWork')
    expect(
      isScreenUnlocked('taxDetails', 'rightToWork', saved, 'profileAndChecks'),
    ).toBe(false)
    expect(
      isScreenUnlocked('review', 'rightToWork', saved, 'profileAndChecks'),
    ).toBe(false)
  })

  it('gate on with a provider: ID holds the worker too', () => {
    expect(
      passableCheckSteps(storyVerification(), {
        ...gateOn,
        identityProviderAvailable: true,
      }),
    ).toEqual([])
  })
})

describe('what a worker may type (FE-643)', () => {
  it('share codes', () => {
    expect(isShareCode('W12 345 678')).toBe(true)
    expect(isShareCode('w12-345-678')).toBe(true)
    expect(isShareCode('S12345678')).toBe(false)
    expect(isShareCode('W1234567')).toBe(false)
  })

  it('NI numbers and UTRs', () => {
    expect(isNiNumber('ab 12 34 56 c')).toBe(true)
    expect(isNiNumber('GB123456C')).toBe(false)
    expect(isNiNumber('AB123456E')).toBe(false)
    expect(isUtr('12345 67890')).toBe(true)
    expect(isUtr('1234567890K')).toBe(true)
    expect(isUtr('123456789')).toBe(false)
  })

  const form = (patch: object) => ({
    shareCode: '',
    taxKind: 'NI_NUMBER' as const,
    taxValue: '',
    ...patch,
  })

  it('an empty field is fine while the check can be passed', () => {
    expect(validateCheckScreen('rightToWork', form({}), ALL)).toEqual({})
    expect(validateCheckScreen('taxDetails', form({}), ALL)).toEqual({})
    expect(validateCheckScreen('identity', form({}), [])).toEqual({})
  })

  it('an empty field stops the worker when the check is needed', () => {
    expect(validateCheckScreen('rightToWork', form({}), [])).toEqual({
      shareCode: 'shareCodeRequired',
    })
    expect(validateCheckScreen('taxDetails', form({}), [])).toEqual({
      taxValue: 'taxValueRequired',
    })
  })

  it('a typed value must be the right shape, needed or not', () => {
    expect(
      validateCheckScreen('rightToWork', form({ shareCode: 'nope' }), ALL),
    ).toEqual({ shareCode: 'shareCodeInvalid' })
    expect(
      validateCheckScreen(
        'rightToWork',
        form({ shareCode: 'W12 345 678' }),
        [],
      ),
    ).toEqual({})
    expect(
      validateCheckScreen('taxDetails', form({ taxValue: '123' }), ALL),
    ).toEqual({ taxValue: 'niNumberInvalid' })
    expect(
      validateCheckScreen(
        'taxDetails',
        form({ taxKind: 'UTR', taxValue: '123' }),
        ALL,
      ),
    ).toEqual({ taxValue: 'utrInvalid' })
    expect(
      validateCheckScreen(
        'taxDetails',
        form({ taxKind: 'UTR', taxValue: '1234567890' }),
        [],
      ),
    ).toEqual({})
  })
})

describe('what each check shows (FE-643)', () => {
  it('ID: coming soon until a provider is connected', () => {
    const view = (status: string | null, providerAvailable = false) =>
      getIdentityCheckView({ status: status as never, providerAvailable })
    expect(view(null)).toBe('comingSoon')
    expect(view('NOT_STARTED')).toBe('comingSoon')
    expect(view('NOT_STARTED', true)).toBe('notStarted')
    expect(view('PENDING')).toBe('pending')
    expect(view('VERIFIED')).toBe('verified')
    expect(view('FAILED')).toBe('failed')
  })

  it('right to work: each state has its own view', () => {
    const view = (patch: Record<string, unknown>) =>
      getRightToWorkView(storyVerification({ rightToWork: patch }).rightToWork)
    expect(getRightToWorkView(null)).toBe('notStarted')
    expect(view({})).toBe('notStarted')
    expect(view({ status: 'PENDING' })).toBe('pending')
    expect(view({ status: 'VERIFIED' })).toBe('verified')
    expect(view({ status: 'VERIFIED', recheckDue: true })).toBe('recheckDue')
    expect(
      view({ status: 'VERIFIED', recheckDue: true, renewalPending: true }),
    ).toBe('renewalPending')
    expect(view({ status: 'FAILED' })).toBe('failed')
    expect(view({ status: 'EXPIRED' })).toBe('expired')
  })

  it('tax details: on file or not', () => {
    expect(getTaxDetailsView(null)).toBe('notStarted')
    expect(getTaxDetailsView({ complete: false })).toBe('notStarted')
    expect(getTaxDetailsView({ complete: true })).toBe('complete')
  })
})
