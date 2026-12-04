/** The API's setup sub-steps (`saveWorkerSetupStep`). It takes them in any order. */
export type WorkerSetupSubStepId =
  | 'profile.details'
  | 'profile.photo'
  | 'profile.bio'
  | 'services.skills'
  | 'services.experience'
  | 'area.location'
  | 'area.travel'
  | 'verify.phone'
  | 'verify.portfolio'
  | 'review.submit'
  // Not API sub-steps: the three verification checks (FE-643). A check is
  // "saved" when the API says it is done; see `helpers/workerSetupChecks`.
  | WorkerSetupCheckStepId

export type WorkerSetupCheckStepId =
  | 'check.identity'
  | 'check.rightToWork'
  | 'check.taxDetails'

/** The verification screens (FE-643), in order. */
export type WorkerSetupCheckScreenId = 'identity' | 'rightToWork' | 'taxDetails'

/** The screens of /worker/setup, in order (README.md). */
export type WorkerSetupScreenId =
  | 'about'
  | 'work'
  | 'profile'
  | 'area'
  | 'phone'
  | WorkerSetupCheckScreenId
  | 'review'

/**
 * Which screens setup has: the six profile screens, those plus the three
 * checks, or the checks alone for someone who is already a worker.
 */
export type WorkerSetupFlow = 'profile' | 'profileAndChecks' | 'checks'

export type WorkerSetupViewName =
  | 'setup.signIn'
  | 'setup.loading'
  | 'setup.loadError'
  | 'setup.complete'
  | 'setup.about'
  | 'setup.work'
  | 'setup.profile'
  | 'setup.area'
  | 'setup.phone'
  | 'setup.identity'
  | 'setup.rightToWork'
  | 'setup.taxDetails'
  | 'setup.review'

export type WorkerSetupViewInput = {
  /** Signed out, loading, failed to load, already a worker, or setting up. */
  status: 'guest' | 'loading' | 'error' | 'complete' | 'ready'
  screen: WorkerSetupScreenId
}

/** Blocks a screen renders, in order. */
export type WorkerSetupSection =
  | 'name'
  | 'dateOfBirth'
  | 'photo'
  | 'trade'
  | 'skills'
  | 'experience'
  | 'qualifications'
  | 'headline'
  | 'bio'
  | 'portfolio'
  | 'area'
  | 'travel'
  | 'phone'
  | 'identityCheck'
  | 'rightToWorkCheck'
  | 'taxDetailsCheck'
  | 'strength'
  | 'preview'
  | 'notes'

export type WorkerSetupScreenView = {
  layout: 'screen'
  screen: WorkerSetupScreenId
  /** Saved in this order when the worker continues. */
  subSteps: readonly WorkerSetupSubStepId[]
  sections: readonly WorkerSetupSection[]
  primary: 'continue' | 'finish'
}

export type WorkerSetupViewConfig =
  /** `exit`: back to `?next`, else the worker's profile. */
  | { layout: 'redirect'; to: 'login' | 'exit' }
  | { layout: 'splash' }
  | { layout: 'error' }
  | WorkerSetupScreenView
