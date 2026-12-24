import {
  type WorkerSetupCheckScreenId,
  type WorkerSetupCheckStepId,
  type WorkerSetupFlow,
  type WorkerSetupVerification,
  passportOffered,
} from '../views'
import type { WorkerSetupFormState } from './workerSetupFormState'
import type { WorkerSetupFieldErrors } from './workerSetupValidation'

/** `workerVerificationSettings`: how the API is set up (BE-158). */
export type WorkerSetupCheckSettings = {
  /** Quoting and booking need the checks now. */
  gateEnabled: boolean
  /** The API can store a share code and tax details. */
  storageAvailable: boolean
  identityProviderAvailable: boolean
}

export const NO_CHECK_SETTINGS: WorkerSetupCheckSettings = {
  gateEnabled: false,
  storageAvailable: false,
  identityProviderAvailable: false,
}

/**
 * Which screens setup has. The checks appear once the API can store them (or
 * needs them). Someone who is already a worker sees the checks alone, when
 * the gate is on and one is missing, or when they ask for them (`?checks=1`).
 */
export function workerSetupFlow(input: {
  settings: WorkerSetupCheckSettings
  isWorker: boolean
  checksComplete: boolean
  asked: boolean
}): WorkerSetupFlow | 'none' {
  const { settings } = input
  const available = settings.gateEnabled || settings.storageAvailable
  if (!input.isWorker) return available ? 'profileAndChecks' : 'profile'
  if (!available) return 'none'
  if (input.asked) return 'checks'
  return settings.gateEnabled && !input.checksComplete ? 'checks' : 'none'
}

const CHECK_STEPS: Record<WorkerSetupCheckScreenId, WorkerSetupCheckStepId> = {
  identity: 'check.identity',
  rightToWork: 'check.rightToWork',
  taxDetails: 'check.taxDetails',
}

export function isCheckScreen(
  screen: string,
): screen is WorkerSetupCheckScreenId {
  return screen in CHECK_STEPS
}

/**
 * The checks the worker has done their part of: ID verified, a right to work
 * check that passed or is waiting for us, tax details on file.
 */
export function doneCheckSteps(
  verification: WorkerSetupVerification | null | undefined,
): WorkerSetupCheckStepId[] {
  if (!verification) return []
  const done: WorkerSetupCheckStepId[] = []
  if (verification.identity.status === 'VERIFIED') done.push('check.identity')
  const { status, renewalPending } = verification.rightToWork
  if (status === 'PENDING' || status === 'VERIFIED' || renewalPending) {
    done.push('check.rightToWork')
  }
  if (verification.taxDetails.complete) done.push('check.taxDetails')
  return done
}

/**
 * The checks a worker may go past. With the gate off, all of them. With it
 * on, the ones done, and ID while no provider is connected (nobody can do it).
 */
export function passableCheckSteps(
  verification: WorkerSetupVerification | null | undefined,
  settings: WorkerSetupCheckSettings,
): WorkerSetupCheckStepId[] {
  if (!settings.gateEnabled) return Object.values(CHECK_STEPS)
  const done = doneCheckSteps(verification)
  return settings.identityProviderAvailable || done.includes('check.identity')
    ? done
    : ['check.identity', ...done]
}

const strip = (value: string) => value.replace(/[\s-]/g, '').toUpperCase()

/** gov.uk: nine characters; a right to work code starts with W. */
export function isShareCode(value: string): boolean {
  return /^W[A-Z0-9]{8}$/.test(strip(value))
}

/** Two letters, six digits, a letter A to D. The API also refuses prefixes HMRC does not issue. */
export function isNiNumber(value: string): boolean {
  return /^(?!BG|GB|KN|NK|NT|TN|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]\d{6}[A-D]$/.test(
    strip(value),
  )
}

/** Ten digits (a trailing K is dropped). */
export function isUtr(value: string): boolean {
  return /^\d{10}$/.test(strip(value).replace(/K$/, ''))
}

type RightToWorkCheck = Parameters<typeof passportOffered>[0]

/** The way the worker chose; a share code while the passport check is not offered. */
export function chosenRightToWorkMethod(
  form: Pick<WorkerSetupFormState, 'rightToWorkMethod'>,
  check: RightToWorkCheck,
): WorkerSetupFormState['rightToWorkMethod'] {
  return passportOffered(check) ? form.rightToWorkMethod : 'SHARE_CODE'
}

/** What Continue sends from the right to work screen. */
export type RightToWorkToSend =
  | { method: 'SHARE_CODE'; shareCode: string }
  | { method: 'MANUAL_PASSPORT' }

/**
 * The way the worker chose: a typed share code, or a request for a manual
 * passport check (BE-174). Null when there is nothing to send: no code typed,
 * or the passport check is waiting already.
 */
export function rightToWorkToSend(
  form: Pick<WorkerSetupFormState, 'rightToWorkMethod' | 'shareCode'>,
  check: RightToWorkCheck,
): RightToWorkToSend | null {
  if (chosenRightToWorkMethod(form, check) === 'MANUAL_PASSPORT') {
    return check?.pendingMethod === 'MANUAL_PASSPORT'
      ? null
      : { method: 'MANUAL_PASSPORT' }
  }
  const shareCode = form.shareCode.trim()
  return shareCode ? { method: 'SHARE_CODE', shareCode } : null
}

/**
 * Problems that stop the worker leaving a check screen. An empty field is
 * fine when the check is passable (nothing is sent); a typed value must be
 * the right shape. A passport check needs nothing typed.
 */
export function validateCheckScreen(
  screen: WorkerSetupCheckScreenId,
  form: Pick<
    WorkerSetupFormState,
    'rightToWorkMethod' | 'shareCode' | 'taxKind' | 'taxValue'
  >,
  passable: readonly string[],
  check?: RightToWorkCheck,
): WorkerSetupFieldErrors {
  const required = !passable.includes(CHECK_STEPS[screen])
  if (screen === 'rightToWork') {
    if (chosenRightToWorkMethod(form, check) === 'MANUAL_PASSPORT') return {}
    const code = form.shareCode.trim()
    if (!code) return required ? { shareCode: 'shareCodeRequired' } : {}
    return isShareCode(code) ? {} : { shareCode: 'shareCodeInvalid' }
  }
  if (screen === 'taxDetails') {
    const value = form.taxValue.trim()
    if (!value) return required ? { taxValue: 'taxValueRequired' } : {}
    if (form.taxKind === 'UTR') {
      return isUtr(value) ? {} : { taxValue: 'utrInvalid' }
    }
    return isNiNumber(value) ? {} : { taxValue: 'niNumberInvalid' }
  }
  return {}
}
