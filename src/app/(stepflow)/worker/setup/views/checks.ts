import type { MeWorkerSetupQuery } from '@codegen/schema'

/** `worker.verification` as setup reads it (FE-643). */
export type WorkerSetupVerification = NonNullable<
  NonNullable<NonNullable<MeWorkerSetupQuery['me']>['worker']>['verification']
>

/**
 * What a check's screen shows in one state. The copy for a view is under
 * `checks.<check>.states.<state>` in `../i11n.json`.
 */
export type WorkerSetupCheckView = {
  /** The status pill's colour. */
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger'
  /** The worker can type a value in this state. */
  form: boolean
  /** Show what is on file: the share code, or which tax number. */
  onFile: boolean
  /** Show the date a time-limited right ends. */
  expiry: boolean
}

export type IdentityCheckViewName =
  | 'comingSoon'
  | 'notStarted'
  | 'pending'
  | 'verified'
  | 'failed'

export const IDENTITY_CHECK_VIEWS: Record<
  IdentityCheckViewName,
  WorkerSetupCheckView
> = {
  /** No provider is connected (BE-160). */
  comingSoon: { tone: 'neutral', form: false, onFile: false, expiry: false },
  notStarted: { tone: 'neutral', form: false, onFile: false, expiry: false },
  pending: { tone: 'info', form: false, onFile: false, expiry: false },
  verified: { tone: 'success', form: false, onFile: false, expiry: false },
  failed: { tone: 'danger', form: false, onFile: false, expiry: false },
}

type IdentityInput = {
  status: WorkerSetupVerification['identity']['status'] | null | undefined
  providerAvailable: boolean
}

/** The one place that decides what the ID check shows. */
export function getIdentityCheckView({
  status,
  providerAvailable,
}: IdentityInput): IdentityCheckViewName {
  if (status === 'VERIFIED') return 'verified'
  if (status === 'PENDING') return 'pending'
  if (status === 'FAILED') return 'failed'
  return providerAvailable ? 'notStarted' : 'comingSoon'
}

export type RightToWorkViewName =
  | 'notStarted'
  | 'pending'
  | 'verified'
  | 'recheckDue'
  | 'renewalPending'
  | 'failed'
  | 'expired'

export const RIGHT_TO_WORK_VIEWS: Record<
  RightToWorkViewName,
  WorkerSetupCheckView
> = {
  notStarted: { tone: 'neutral', form: true, onFile: false, expiry: false },
  /** Waiting for the check; the worker can correct the code. */
  pending: { tone: 'info', form: true, onFile: true, expiry: false },
  verified: { tone: 'success', form: false, onFile: false, expiry: true },
  /** Still verified; a new code is wanted before the right ends. */
  recheckDue: { tone: 'warning', form: true, onFile: false, expiry: true },
  /** Still verified; the new code is waiting for its check. */
  renewalPending: { tone: 'info', form: false, onFile: true, expiry: true },
  failed: { tone: 'danger', form: true, onFile: false, expiry: false },
  expired: { tone: 'danger', form: true, onFile: false, expiry: true },
}

type RightToWorkInput = Pick<
  WorkerSetupVerification['rightToWork'],
  'status' | 'recheckDue' | 'renewalPending'
>

/** The one place that decides what the right to work check shows. */
export function getRightToWorkView(
  check: RightToWorkInput | null | undefined,
): RightToWorkViewName {
  if (!check) return 'notStarted'
  if (check.status === 'PENDING') return 'pending'
  if (check.status === 'FAILED') return 'failed'
  if (check.status === 'EXPIRED') return 'expired'
  if (check.status !== 'VERIFIED') return 'notStarted'
  if (check.renewalPending) return 'renewalPending'
  return check.recheckDue ? 'recheckDue' : 'verified'
}

export type TaxDetailsViewName = 'notStarted' | 'complete'

export const TAX_DETAILS_VIEWS: Record<
  TaxDetailsViewName,
  WorkerSetupCheckView
> = {
  notStarted: { tone: 'neutral', form: true, onFile: false, expiry: false },
  /** On file; typing a new number replaces it. */
  complete: { tone: 'success', form: true, onFile: true, expiry: false },
}

/** The one place that decides what the tax details check shows. */
export function getTaxDetailsView(
  check:
    | Pick<WorkerSetupVerification['taxDetails'], 'complete'>
    | null
    | undefined,
): TaxDetailsViewName {
  return check?.complete ? 'complete' : 'notStarted'
}
