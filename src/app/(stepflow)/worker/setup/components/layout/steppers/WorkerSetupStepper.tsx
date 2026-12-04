'use client'

import { useI11n } from '@/i18n/useI11n'
import { Stepper } from '@ui'

import { useWorkerSetup } from '../../../context/WorkerSetupProvider'
import { isScreenDone } from '../../../helpers/workerSetupScreens'
import bag from '../../../i11n.json'
import { type WorkerSetupScreenId, workerSetupScreens } from '../../../views'

/** The setup screens on the desktop rail; open ones are buttons. */
export function WorkerSetupStepper() {
  const screens = useI11n(bag).screens
  const { screen, flow, completed, goToScreen, isScreenUnlocked } =
    useWorkerSetup()
  const views = workerSetupScreens(flow)

  return (
    <Stepper
      steps={views.map((view) => ({
        id: view.screen,
        label: screens[view.screen].label,
      }))}
      activeSubStepId={screen}
      completedSubStepIds={views
        .filter((view) => isScreenDone(view.screen, completed))
        .map((view) => view.screen)}
      isSubStepUnlocked={(id) => isScreenUnlocked(id as WorkerSetupScreenId)}
      onSelectSubStep={(id) => goToScreen(id as WorkerSetupScreenId)}
      maxW="320px"
    />
  )
}
