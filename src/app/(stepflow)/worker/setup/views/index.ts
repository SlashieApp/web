import { getWorkerSetupView } from './getWorkerSetupView'
import { setupAbout } from './setup.about'
import { setupArea } from './setup.area'
import { setupComplete } from './setup.complete'
import { setupIdentity } from './setup.identity'
import { setupLoadError } from './setup.loadError'
import { setupLoading } from './setup.loading'
import { setupPhone } from './setup.phone'
import { setupProfile } from './setup.profile'
import { setupReview } from './setup.review'
import { setupRightToWork } from './setup.rightToWork'
import { setupSignIn } from './setup.signIn'
import { setupTaxDetails } from './setup.taxDetails'
import { setupWork } from './setup.work'
import type {
  WorkerSetupFlow,
  WorkerSetupScreenId,
  WorkerSetupScreenView,
  WorkerSetupViewConfig,
  WorkerSetupViewName,
} from './types'

export { getWorkerSetupView }
export {
  IDENTITY_CHECK_VIEWS,
  RIGHT_TO_WORK_VIEWS,
  TAX_DETAILS_VIEWS,
  getIdentityCheckView,
  getRightToWorkCopy,
  getRightToWorkView,
  getTaxDetailsView,
  passportOffered,
} from './checks'
export type { WorkerSetupCheckView, WorkerSetupVerification } from './checks'
export type {
  WorkerSetupCheckScreenId,
  WorkerSetupCheckStepId,
  WorkerSetupFlow,
  WorkerSetupScreenId,
  WorkerSetupScreenView,
  WorkerSetupSection,
  WorkerSetupSubStepId,
  WorkerSetupViewConfig,
  WorkerSetupViewInput,
  WorkerSetupViewName,
} from './types'

export const WORKER_SETUP_VIEWS: Record<
  WorkerSetupViewName,
  WorkerSetupViewConfig
> = {
  'setup.signIn': setupSignIn,
  'setup.loading': setupLoading,
  'setup.loadError': setupLoadError,
  'setup.complete': setupComplete,
  'setup.about': setupAbout,
  'setup.work': setupWork,
  'setup.profile': setupProfile,
  'setup.area': setupArea,
  'setup.phone': setupPhone,
  'setup.identity': setupIdentity,
  'setup.rightToWork': setupRightToWork,
  'setup.taxDetails': setupTaxDetails,
  'setup.review': setupReview,
}

/** The six profile screens, in order. */
export const WORKER_SETUP_SCREENS = [
  setupAbout,
  setupWork,
  setupProfile,
  setupArea,
  setupPhone,
  setupReview,
] as WorkerSetupScreenView[]

/** The three verification screens (FE-643), in order. */
export const WORKER_SETUP_CHECK_SCREENS = [
  setupIdentity,
  setupRightToWork,
  setupTaxDetails,
] as WorkerSetupScreenView[]

const SCREENS_BY_FLOW: Record<WorkerSetupFlow, WorkerSetupScreenView[]> = {
  profile: WORKER_SETUP_SCREENS,
  // The checks sit after Phone and before Review.
  profileAndChecks: [
    ...WORKER_SETUP_SCREENS.slice(0, -1),
    ...WORKER_SETUP_CHECK_SCREENS,
    ...WORKER_SETUP_SCREENS.slice(-1),
  ],
  checks: WORKER_SETUP_CHECK_SCREENS,
}

/** A flow's screens, in order. */
export function workerSetupScreens(
  flow: WorkerSetupFlow,
): WorkerSetupScreenView[] {
  return SCREENS_BY_FLOW[flow]
}

export function workerSetupScreen(
  id: WorkerSetupScreenId,
): WorkerSetupScreenView {
  return WORKER_SETUP_VIEWS[
    getWorkerSetupView({ status: 'ready', screen: id })
  ] as WorkerSetupScreenView
}
