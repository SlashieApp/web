import {
  type WorkerSetupFlow,
  type WorkerSetupScreenId,
  type WorkerSetupSubStepId,
  workerSetupScreen,
  workerSetupScreens,
} from '../views'

/** Optional in the API too: setup finishes without them. */
const OPTIONAL_SUB_STEPS = new Set<WorkerSetupSubStepId>([
  'area.travel',
  'verify.portfolio',
])

/**
 * Screen order. Setup has six profile screens; with the verification checks
 * (FE-643) it has nine; someone who is already a worker sees the three
 * checks alone. Every helper takes the flow last and defaults to the six.
 */
function order(flow: WorkerSetupFlow): WorkerSetupScreenId[] {
  return workerSetupScreens(flow).map((view) => view.screen)
}

export function screenCount(flow: WorkerSetupFlow = 'profile'): number {
  return order(flow).length
}

/** Every required sub-step of the screen is saved. */
export function isScreenDone(
  screen: WorkerSetupScreenId,
  completed: ReadonlySet<string>,
): boolean {
  return workerSetupScreen(screen).subSteps.every(
    (step) => OPTIONAL_SUB_STEPS.has(step) || completed.has(step),
  )
}

/** A returning worker picks up at the first screen not done, in web order. */
export function resumeScreen(
  completed: ReadonlySet<string>,
  flow: WorkerSetupFlow = 'profile',
): WorkerSetupScreenId {
  const screens = order(flow)
  return (
    screens.find((screen) => !isScreenDone(screen, completed)) ??
    (screens.at(-1) as WorkerSetupScreenId)
  )
}

/** Open: the current screen, any done screen, or one whose earlier screens are all done. */
export function isScreenUnlocked(
  screen: WorkerSetupScreenId,
  active: WorkerSetupScreenId,
  completed: ReadonlySet<string>,
  flow: WorkerSetupFlow = 'profile',
): boolean {
  if (screen === active || isScreenDone(screen, completed)) return true
  const screens = order(flow)
  return screens
    .slice(0, screens.indexOf(screen))
    .every((earlier) => isScreenDone(earlier, completed))
}

export function nextScreen(
  screen: WorkerSetupScreenId,
  flow: WorkerSetupFlow = 'profile',
): WorkerSetupScreenId | null {
  const screens = order(flow)
  return screens[screens.indexOf(screen) + 1] ?? null
}

export function previousScreen(
  screen: WorkerSetupScreenId,
  flow: WorkerSetupFlow = 'profile',
): WorkerSetupScreenId | null {
  const screens = order(flow)
  return screens[screens.indexOf(screen) - 1] ?? null
}

/** 1-based, for "Step 2 of 6". */
export function screenNumber(
  screen: WorkerSetupScreenId,
  flow: WorkerSetupFlow = 'profile',
): number {
  return order(flow).indexOf(screen) + 1
}
