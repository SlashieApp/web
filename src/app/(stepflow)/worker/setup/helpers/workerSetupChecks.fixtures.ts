import type { WorkerSetupVerification } from '../views'

/** `worker.verification` for stories and tests: nothing started, then the patch. */
export function storyVerification(
  patch: {
    gateEnabled?: boolean
    identity?: Record<string, unknown>
    rightToWork?: Record<string, unknown>
    taxDetails?: Record<string, unknown>
  } = {},
): WorkerSetupVerification {
  return {
    gateEnabled: patch.gateEnabled ?? false,
    complete: false,
    missing: [],
    identity: {
      status: 'NOT_STARTED',
      providerAvailable: false,
      ...patch.identity,
    },
    rightToWork: {
      status: 'NOT_STARTED',
      method: null,
      pendingMethod: null,
      shareCode: null,
      expiresAt: null,
      recheckAt: null,
      recheckDue: false,
      renewalPending: false,
      renewalShareCode: null,
      ...patch.rightToWork,
    },
    taxDetails: {
      complete: false,
      kind: null,
      dateOfBirthOnFile: true,
      ...patch.taxDetails,
    },
  } as WorkerSetupVerification
}
