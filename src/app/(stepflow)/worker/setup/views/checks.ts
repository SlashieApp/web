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
  | 'passportPending'
  | 'verified'
  | 'recheckDue'
  | 'renewalPending'
  | 'passportRenewalPending'
  | 'failed'
  | 'passportFailed'
  | 'expired'

/**
 * What the right to work screen shows in one state. Where it has a `form`, the
 * worker types a share code or, while `passportOffered`, picks one of two ways:
 * that, or a manual check of a British or Irish passport to ask for (BE-174).
 */
export type RightToWorkCheckView = WorkerSetupCheckView & {
  /** Under the passport option, say what happens next: not while one is waiting. */
  passportNote: boolean
}

export const RIGHT_TO_WORK_VIEWS: Record<
  RightToWorkViewName,
  RightToWorkCheckView
> = {
  notStarted: {
    tone: 'neutral',
    form: true,
    onFile: false,
    expiry: false,
    passportNote: true,
  },
  /** A share code is waiting for its check; the worker can correct it. */
  pending: {
    tone: 'info',
    form: true,
    onFile: true,
    expiry: false,
    passportNote: true,
  },
  /** A passport check is waiting for an admin; a share code can take its place. */
  passportPending: {
    tone: 'info',
    form: true,
    onFile: false,
    expiry: false,
    passportNote: false,
  },
  verified: {
    tone: 'success',
    form: false,
    onFile: false,
    expiry: true,
    passportNote: false,
  },
  /** Still verified; a new check is wanted before the right ends. */
  recheckDue: {
    tone: 'warning',
    form: true,
    onFile: false,
    expiry: true,
    passportNote: true,
  },
  /** Still verified; the new code is waiting for its check. */
  renewalPending: {
    tone: 'info',
    form: false,
    onFile: true,
    expiry: true,
    passportNote: false,
  },
  /** Still verified; a passport check for the renewal is waiting for an admin. */
  passportRenewalPending: {
    tone: 'info',
    form: false,
    onFile: false,
    expiry: true,
    passportNote: false,
  },
  failed: {
    tone: 'danger',
    form: true,
    onFile: false,
    expiry: false,
    passportNote: true,
  },
  passportFailed: {
    tone: 'danger',
    form: true,
    onFile: false,
    expiry: false,
    passportNote: true,
  },
  expired: {
    tone: 'danger',
    form: true,
    onFile: false,
    expiry: true,
    passportNote: true,
  },
}

type RightToWorkInput = Pick<
  WorkerSetupVerification['rightToWork'],
  'status' | 'method' | 'pendingMethod' | 'recheckDue' | 'renewalPending'
>

/** The one place that decides what the right to work check shows. */
export function getRightToWorkView(
  check: RightToWorkInput | null | undefined,
): RightToWorkViewName {
  if (!check) return 'notStarted'
  const verified = check.status === 'VERIFIED'
  const passportWaits = check.pendingMethod === 'MANUAL_PASSPORT'
  if (check.status === 'PENDING' || check.renewalPending) {
    // An old right can run out while its new check waits: then it is a first check.
    if (!verified) return passportWaits ? 'passportPending' : 'pending'
    return passportWaits ? 'passportRenewalPending' : 'renewalPending'
  }
  if (check.status === 'FAILED') {
    return check.method === 'MANUAL_PASSPORT' ? 'passportFailed' : 'failed'
  }
  if (check.status === 'EXPIRED') return 'expired'
  if (!verified) return 'notStarted'
  return check.recheckDue ? 'recheckDue' : 'verified'
}

type PassportOfferInput = Pick<
  WorkerSetupVerification['rightToWork'],
  'passportAvailable' | 'pendingMethod'
>

/**
 * Whether the worker can pick the passport check: while the API takes them,
 * and for a worker whose own is waiting, who can still change to a share code.
 * When not, a share code is the one way to show it.
 */
export function passportOffered(
  check: PassportOfferInput | null | undefined,
): boolean {
  return (
    Boolean(check?.passportAvailable) ||
    check?.pendingMethod === 'MANUAL_PASSPORT'
  )
}

type CheckCopy = { badge: string; body: string }

/**
 * The words of a right to work state. The states that name the passport check
 * have a line of their own (`shareCodeOnly`) for when it is not offered.
 */
export function getRightToWorkCopy(
  copy: {
    states: Record<RightToWorkViewName, CheckCopy>
    shareCodeOnly: Partial<Record<RightToWorkViewName, string>>
  },
  name: RightToWorkViewName,
  offered: boolean,
): CheckCopy {
  const state = copy.states[name]
  const body = offered ? undefined : copy.shareCodeOnly[name]
  return body ? { ...state, body } : state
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
