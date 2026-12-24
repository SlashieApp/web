import {
  IDENTITY_CHECK_VIEWS,
  type IdentityCheckViewName,
  RIGHT_TO_WORK_VIEWS,
  type RightToWorkViewName,
  TAX_DETAILS_VIEWS,
  type TaxDetailsViewName,
  type WorkerSetupCheckView,
  getIdentityCheckView,
  getRightToWorkView,
  getTaxDetailsView,
  passportOffered,
} from '@/app/(stepflow)/worker/setup/views/checks'

/** What the Profile card needs from `me.worker.verification` (FE-647). */
export type ProfileChecksVerification = {
  identity: { status: string; providerAvailable: boolean }
  rightToWork: {
    status: string
    method?: string | null
    pendingMethod?: string | null
    expiresAt?: unknown
    recheckDue: boolean
    renewalPending: boolean
    passportAvailable: boolean
  }
  taxDetails: { complete: boolean }
}

/** `workerVerificationSettings`, as far as the card reads it. */
export type ProfileChecksSettings = {
  gateEnabled: boolean
  storageAvailable: boolean
  identityProviderAvailable: boolean
}

type Row<Check extends string, State extends string> = {
  check: Check
  /** The state name worker setup uses, so both show the same words. */
  state: State
  tone: WorkerSetupCheckView['tone']
}

export type ProfileChecks = {
  identity: Row<'identity', IdentityCheckViewName>
  rightToWork: Row<'rightToWork', RightToWorkViewName> & {
    /** The badge is not enough: the state's own sentence shows under the row. */
    explain: boolean
    /** The passport check can be picked: that sentence may name it. */
    passportOffered: boolean
    /** When a time-limited right ends, when the state shows it. */
    expiresAt: string | null
  }
  taxDetails: Row<'taxDetails', TaxDetailsViewName>
  /** `finish`: something is waiting for the worker. `view`: nothing is. */
  action: 'finish' | 'view'
}

/** Right to work states where the worker has to show it again. */
const SHOW_AGAIN: ReadonlySet<RightToWorkViewName> = new Set([
  'recheckDue',
  'failed',
  'passportFailed',
  'expired',
])

/** A passport check is waiting: the card says who gets in touch (BE-174). */
const PASSPORT_WAITING: ReadonlySet<RightToWorkViewName> = new Set([
  'passportPending',
  'passportRenewalPending',
])

/**
 * The checks card on Profile, or null when it does not show: the worker has
 * not finished setup (setup shows the checks itself), or the API cannot take
 * the checks yet (the same rule as worker setup).
 */
export function getProfileChecks(input: {
  finishedSetup: boolean
  settings: ProfileChecksSettings | null | undefined
  verification: ProfileChecksVerification | null | undefined
}): ProfileChecks | null {
  const { settings, verification } = input
  if (!input.finishedSetup || !settings || !verification) return null
  if (!settings.gateEnabled && !settings.storageAvailable) return null

  const identity = getIdentityCheckView({
    status: verification.identity.status as Parameters<
      typeof getIdentityCheckView
    >[0]['status'],
    providerAvailable:
      verification.identity.providerAvailable &&
      settings.identityProviderAvailable,
  })
  const rightToWork = getRightToWorkView(
    verification.rightToWork as Parameters<typeof getRightToWorkView>[0],
  )
  const taxDetails = getTaxDetailsView(verification.taxDetails)

  const expiresAt = verification.rightToWork.expiresAt
  const waitingForWorker =
    identity === 'notStarted' ||
    rightToWork === 'notStarted' ||
    SHOW_AGAIN.has(rightToWork) ||
    taxDetails === 'notStarted'

  return {
    identity: {
      check: 'identity',
      state: identity,
      tone: IDENTITY_CHECK_VIEWS[identity].tone,
    },
    rightToWork: {
      check: 'rightToWork',
      state: rightToWork,
      tone: RIGHT_TO_WORK_VIEWS[rightToWork].tone,
      explain: SHOW_AGAIN.has(rightToWork) || PASSPORT_WAITING.has(rightToWork),
      passportOffered: passportOffered(
        verification.rightToWork as Parameters<typeof passportOffered>[0],
      ),
      expiresAt:
        RIGHT_TO_WORK_VIEWS[rightToWork].expiry && expiresAt
          ? String(expiresAt)
          : null,
    },
    taxDetails: {
      check: 'taxDetails',
      state: taxDetails,
      tone: TAX_DETAILS_VIEWS[taxDetails].tone,
    },
    action: waitingForWorker ? 'finish' : 'view',
  }
}
