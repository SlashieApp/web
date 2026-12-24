import { describe, expect, it } from 'vitest'

import bag from '../i11n.json'
import {
  RIGHT_TO_WORK_VIEWS,
  getIdentityCheckView,
  getRightToWorkCopy,
  getRightToWorkView,
  getTaxDetailsView,
  passportOffered,
  workerSetupScreens,
} from '../views'
import type { RightToWorkViewName } from '../views/checks'
import {
  NO_CHECK_SETTINGS,
  doneCheckSteps,
  isNiNumber,
  isShareCode,
  isUtr,
  passableCheckSteps,
  rightToWorkToSend,
  validateCheckScreen,
  workerSetupFlow,
} from './workerSetupChecks'
import { storyVerification } from './workerSetupChecks.fixtures'
import { formStateFromMeWorkerSetup } from './workerSetupFormState'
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
    rightToWorkMethod: 'SHARE_CODE' as const,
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

describe('a British or Irish passport, checked by hand (BE-174)', () => {
  const WAITING = { pendingMethod: 'MANUAL_PASSPORT' }
  const right = (patch: Record<string, unknown>) =>
    storyVerification({ rightToWork: { passportAvailable: true, ...patch } })
      .rightToWork
  const form = (patch: object = {}) => ({
    rightToWorkMethod: 'MANUAL_PASSPORT' as const,
    shareCode: '',
    taxKind: 'NI_NUMBER' as const,
    taxValue: '',
    ...patch,
  })

  it('has its own state while it waits, and when it did not pass', () => {
    const view = (patch: Record<string, unknown>) =>
      getRightToWorkView(right(patch))
    expect(view({ status: 'PENDING', ...WAITING })).toBe('passportPending')
    expect(
      view({
        status: 'VERIFIED',
        method: 'SHARE_CODE',
        recheckDue: true,
        renewalPending: true,
        ...WAITING,
      }),
    ).toBe('passportRenewalPending')
    expect(view({ status: 'FAILED', method: 'MANUAL_PASSPORT' })).toBe(
      'passportFailed',
    )
    expect(view({ status: 'FAILED', method: 'SHARE_CODE' })).toBe('failed')
  })

  it('reads the same as any other check once it has passed or run out', () => {
    const method = 'MANUAL_PASSPORT'
    expect(getRightToWorkView(right({ status: 'VERIFIED', method }))).toBe(
      'verified',
    )
    expect(getRightToWorkView(right({ status: 'EXPIRED', method }))).toBe(
      'expired',
    )
  })

  it('a right that ran out while its new check waits is being checked', () => {
    const waiting = { status: 'EXPIRED', renewalPending: true }
    const code = right({ ...waiting, pendingMethod: 'SHARE_CODE' })
    const passport = right({ ...waiting, ...WAITING })
    expect(getRightToWorkView(code)).toBe('pending')
    expect(getRightToWorkView(passport)).toBe('passportPending')
    expect(doneCheckSteps(storyVerification({ rightToWork: code }))).toEqual([
      'check.rightToWork',
    ])
  })

  it('every state has its words, in English and Traditional Chinese', () => {
    const states = Object.keys(RIGHT_TO_WORK_VIEWS).sort()
    for (const copy of [bag.en, bag.zh_hk]) {
      expect(Object.keys(copy.checks.rightToWork.states).sort()).toEqual(states)
    }
  })

  it('needs nothing typed, even when the check is needed', () => {
    expect(validateCheckScreen('rightToWork', form(), [], right({}))).toEqual(
      {},
    )
    expect(
      validateCheckScreen(
        'rightToWork',
        form({ shareCode: 'W12' }),
        [],
        right({}),
      ),
    ).toEqual({})
  })

  it('Continue asks for the check once', () => {
    expect(rightToWorkToSend(form(), right({}))).toEqual({
      method: 'MANUAL_PASSPORT',
    })
    // A code left in the field is not sent: the passport is what they chose.
    expect(
      rightToWorkToSend(form({ shareCode: 'W12345678' }), right({})),
    ).toEqual({ method: 'MANUAL_PASSPORT' })
    // It takes the place of a share code that is waiting.
    expect(
      rightToWorkToSend(
        form(),
        right({ status: 'PENDING', pendingMethod: 'SHARE_CODE' }),
      ),
    ).toEqual({ method: 'MANUAL_PASSPORT' })
    // One is with us already.
    expect(
      rightToWorkToSend(form(), right({ status: 'PENDING', ...WAITING })),
    ).toBeNull()
  })

  it('Continue sends a typed share code, and nothing when it is empty', () => {
    const code = (shareCode: string) =>
      form({ rightToWorkMethod: 'SHARE_CODE', shareCode })
    expect(rightToWorkToSend(code(' W12 345 678 '), right({}))).toEqual({
      method: 'SHARE_CODE',
      shareCode: 'W12 345 678',
    })
    expect(rightToWorkToSend(code('  '), right({}))).toBeNull()
    // A code takes the place of a passport check that is waiting.
    expect(
      rightToWorkToSend(
        code('W12345678'),
        right({ status: 'PENDING', ...WAITING }),
      ),
    ).toEqual({ method: 'SHARE_CODE', shareCode: 'W12345678' })
  })

  it('the step starts on the passport only while that check is waiting', () => {
    const start = (patch: Record<string, unknown>) =>
      formStateFromMeWorkerSetup({
        worker: { verification: storyVerification({ rightToWork: patch }) },
      } as unknown as Parameters<typeof formStateFromMeWorkerSetup>[0])
        .rightToWorkMethod
    expect(start({})).toBe('SHARE_CODE')
    expect(start({ status: 'PENDING', ...WAITING })).toBe('MANUAL_PASSPORT')
    expect(start({ status: 'PENDING', pendingMethod: 'SHARE_CODE' })).toBe(
      'SHARE_CODE',
    )
    // Not after it failed: going past the step must not ask again by itself.
    expect(start({ status: 'FAILED', method: 'MANUAL_PASSPORT' })).toBe(
      'SHARE_CODE',
    )
  })
})

describe('the passport check, shown only while the API offers it', () => {
  const right = (patch: Record<string, unknown> = {}) =>
    storyVerification({ rightToWork: patch }).rightToWork
  const waiting = right({
    status: 'PENDING',
    pendingMethod: 'MANUAL_PASSPORT',
  })
  const passport = (shareCode = '') => ({
    rightToWorkMethod: 'MANUAL_PASSPORT' as const,
    shareCode,
    taxKind: 'NI_NUMBER' as const,
    taxValue: '',
  })

  it('is offered when the API says so, or while the worker’s own is waiting', () => {
    expect(passportOffered(null)).toBe(false)
    expect(passportOffered(right())).toBe(false)
    expect(passportOffered(right({ passportAvailable: true }))).toBe(true)
    expect(passportOffered(waiting)).toBe(true)
    // Not for a share code that waits, or a passport check that is over.
    for (const patch of [
      { status: 'PENDING', pendingMethod: 'SHARE_CODE' },
      { status: 'FAILED', method: 'MANUAL_PASSPORT' },
      { status: 'EXPIRED', method: 'MANUAL_PASSPORT' },
    ]) {
      expect(passportOffered(right(patch))).toBe(false)
    }
  })

  it('a passport chosen before it closed counts as a share code', () => {
    expect(rightToWorkToSend(passport(), right())).toBeNull()
    expect(rightToWorkToSend(passport('W12345678'), right())).toEqual({
      method: 'SHARE_CODE',
      shareCode: 'W12345678',
    })
    // Needed now: ask for the code, never let them past with nothing sent.
    expect(validateCheckScreen('rightToWork', passport(), [], right())).toEqual(
      { shareCode: 'shareCodeRequired' },
    )
    expect(
      validateCheckScreen('rightToWork', passport('nope'), [], right()),
    ).toEqual({ shareCode: 'shareCodeInvalid' })
  })

  it('a worker whose check is waiting can leave it, or change to a share code', () => {
    expect(validateCheckScreen('rightToWork', passport(), [], waiting)).toEqual(
      {},
    )
    expect(rightToWorkToSend(passport(), waiting)).toBeNull()
    expect(
      rightToWorkToSend(
        { rightToWorkMethod: 'SHARE_CODE', shareCode: 'W12345678' },
        waiting,
      ),
    ).toEqual({ method: 'SHARE_CODE', shareCode: 'W12345678' })
  })

  it.each([
    ['English', bag.en, /ask for/i],
    ['Traditional Chinese', bag.zh_hk, /申請/],
  ])('no words ask for one while it is not offered: %s', (_, copy, asks) => {
    const words = copy.checks.rightToWork
    // One that is waiting keeps its words: it was asked for already.
    const names = (
      Object.keys(RIGHT_TO_WORK_VIEWS) as RightToWorkViewName[]
    ).filter((name) => !words.states[name].body.match(/We have your|已收到你/))
    expect(names).toHaveLength(Object.keys(RIGHT_TO_WORK_VIEWS).length - 2)
    expect(
      names.filter((name) => asks.test(words.states[name].body)).sort(),
    ).toEqual(Object.keys(words.shareCodeOnly).sort())
    for (const name of names) {
      const state = words.states[name]
      expect(getRightToWorkCopy(words, name, true)).toEqual(state)
      const alone = getRightToWorkCopy(words, name, false)
      expect(alone.badge).toBe(state.badge)
      expect(alone.body).not.toMatch(asks)
    }
    expect(words.passportNotOpen).toBeTruthy()
    expect(copy.serverErrors.RIGHT_TO_WORK_PASSPORT_UNAVAILABLE).toBeTruthy()
  })
})
