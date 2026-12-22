'use client'

import { useMutation, useQuery } from '@apollo/client/react'
import type {
  MeWorkerSetupQuery,
  RequestWorkerManualRightToWorkCheckMutation,
  SaveWorkerSetupStepInput,
  SaveWorkerSetupStepMutation,
  SetWorkerTaxDetailsMutation,
  SubmitWorkerRightToWorkShareCodeMutation,
} from '@codegen/schema'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'

import { getSafeNextPath } from '@/app/(auth)/helpers/authRedirect'
import { isEmailVerified } from '@/app/(auth)/helpers/emailVerification'
import { isPhoneVerified } from '@/app/(auth)/helpers/phoneVerification'
import { useUserStore } from '@/app/(auth)/store/user'
import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { useI11n } from '@/i18n/useI11n'
import { EVENTS, trackFlowFailed, trackFlowSucceeded } from '@/utils/analytics'
import { APP_HOME } from '@/utils/appRoutes'
import { showAppToast } from '@/utils/appToast'

import MeWorkerSetup from '../graphql/MeWorkerSetup.gql'
import RequestWorkerManualRightToWorkCheck from '../graphql/RequestWorkerManualRightToWorkCheck.gql'
import SaveWorkerSetupStep from '../graphql/SaveWorkerSetupStep.gql'
import SetWorkerTaxDetails from '../graphql/SetWorkerTaxDetails.gql'
import SubmitWorkerRightToWorkShareCode from '../graphql/SubmitWorkerRightToWorkShareCode.gql'
import { prefillHeadline } from '../helpers/workerSetupCategories'
import {
  NO_CHECK_SETTINGS,
  type WorkerSetupCheckSettings,
  doneCheckSteps,
  isCheckScreen,
  passableCheckSteps,
  rightToWorkToSend,
  validateCheckScreen,
  workerSetupFlow,
} from '../helpers/workerSetupChecks'
import { workerSetupErrorMessage } from '../helpers/workerSetupErrors'
import {
  type WorkerSetupFormState,
  emptyWorkerSetupFormState,
  formStateFromMeWorkerSetup,
} from '../helpers/workerSetupFormState'
import { resolveWorkerSetupLocation } from '../helpers/workerSetupLocation'
import {
  isScreenUnlocked,
  nextScreen,
  previousScreen,
  resumeScreen,
} from '../helpers/workerSetupScreens'
import {
  mergeMeWorkerSetupQuery,
  mergeSaveWorkerSetupIntoMe,
} from '../helpers/workerSetupSyncMe'
import {
  type WorkerSetupFieldErrors,
  buildSavePayload,
  validateWorkerSetupScreen,
} from '../helpers/workerSetupValidation'
import bag from '../i11n.json'
import {
  type WorkerSetupFlow,
  type WorkerSetupScreenId,
  type WorkerSetupVerification,
  workerSetupScreen,
} from '../views'

/** Loading the setup record, it failed, the worker already finished, or setting up. */
export type WorkerSetupStatus = 'loading' | 'error' | 'complete' | 'ready'

/** The profile photo on its way: a HEIC being converted, then the upload. */
export type WorkerSetupPhotoStage = 'converting' | 'uploading'

/** What the signed-in account has already (photo, verified phone and email). */
export type WorkerSetupAccountState = {
  avatarUrl: string | null
  phoneVerified: boolean
  emailVerified: boolean
}

export type WorkerSetupContextValue = {
  status: WorkerSetupStatus
  retryLoad: () => void
  account: WorkerSetupAccountState
  form: WorkerSetupFormState
  screen: WorkerSetupScreenId
  /** Which screens this visit has: six, nine with the checks, or the checks alone. */
  flow: WorkerSetupFlow
  /** Saved API sub-steps, and the checks the worker has done their part of. */
  completed: ReadonlySet<string>
  /** How the API's verification is set up (FE-643). */
  checkSettings: WorkerSetupCheckSettings
  /** The worker's three checks; null until there is a worker record. */
  verification: WorkerSetupVerification | null
  isSaving: boolean
  /** The photo is converting or uploading: Continue waits for it. */
  photoStage: WorkerSetupPhotoStage | null
  setPhotoStage: (stage: WorkerSetupPhotoStage | null) => void
  fieldErrors: WorkerSetupFieldErrors
  saveError: string | null
  /** Edits clear that field's error only. */
  patchForm: (patch: Partial<WorkerSetupFormState>) => void
  clearErrors: (fields: readonly string[]) => void
  goToScreen: (screen: WorkerSetupScreenId) => void
  goBack: () => void
  saveAndContinue: () => Promise<void>
  isScreenUnlocked: (screen: WorkerSetupScreenId) => boolean
  exitHref: string
  /** Callback ref for the step title: focused when the screen changes. */
  headingRef: (node: HTMLElement | null) => void
  /** Callback ref for the screen body: shows the first problem after Continue. */
  contentRef: (node: HTMLDivElement | null) => void
}

/** Exported for Storybook fixtures; app code goes through the provider. */
export const WorkerSetupContext = createContext<WorkerSetupContextValue | null>(
  null,
)

export function useWorkerSetup() {
  const ctx = useContext(WorkerSetupContext)
  if (!ctx) {
    throw new Error('useWorkerSetup must be used within WorkerSetupProvider')
  }
  return ctx
}

type SavedWorker = SaveWorkerSetupStepMutation['saveWorkerSetupStep']

/** Scrolls to the first field with an error and focuses its control. */
function showFirstProblem(container: HTMLElement) {
  const field = container.querySelector<HTMLElement>(
    '[data-invalid], [aria-invalid="true"]',
  )
  if (!field) return
  field.scrollIntoView({ block: 'center' })
  const control = field.matches('input, textarea, button')
    ? field
    : field.querySelector<HTMLElement>('input, textarea, button')
  control?.focus({ preventScroll: true })
}

export function WorkerSetupProvider({ children }: { children: ReactNode }) {
  const me = useUserStore((s) => s.me)
  const setMe = useUserStore((s) => s.setMe)
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useI11n(bag)
  const localize = useLocalizedHref()
  // Validated: `next` comes from the URL (open-redirect guard).
  const nextPath = getSafeNextPath(searchParams.get('next'))
  const exitHref = nextPath ?? APP_HOME
  const hydratedRef = useRef(false)
  const savingRef = useRef(false)
  const focusedScreenRef = useRef<WorkerSetupScreenId | null>(null)

  const [form, setForm] = useState<WorkerSetupFormState>(
    emptyWorkerSetupFormState,
  )
  const [screen, setScreen] = useState<WorkerSetupScreenId>('about')
  const [savedSteps, setSavedSteps] = useState<ReadonlySet<string>>(new Set())
  const [flow, setFlow] = useState<WorkerSetupFlow>('profile')
  const [checkSettings, setCheckSettings] =
    useState<WorkerSetupCheckSettings>(NO_CHECK_SETTINGS)
  const [verification, setVerification] =
    useState<WorkerSetupVerification | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [complete, setComplete] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [photoStage, setPhotoStage] = useState<WorkerSetupPhotoStage | null>(
    null,
  )
  const [fieldErrors, setFieldErrors] = useState<WorkerSetupFieldErrors>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [problemCount, setProblemCount] = useState(0)

  const { data, loading, error, refetch } = useQuery<MeWorkerSetupQuery>(
    MeWorkerSetup,
    { fetchPolicy: 'network-only' },
  )
  const [saveStep] =
    useMutation<SaveWorkerSetupStepMutation>(SaveWorkerSetupStep)
  const [submitShareCode] =
    useMutation<SubmitWorkerRightToWorkShareCodeMutation>(
      SubmitWorkerRightToWorkShareCode,
    )
  const [requestPassportCheck] =
    useMutation<RequestWorkerManualRightToWorkCheckMutation>(
      RequestWorkerManualRightToWorkCheck,
    )
  const [saveTaxDetails] =
    useMutation<SetWorkerTaxDetailsMutation>(SetWorkerTaxDetails)

  // Ticks on the rail: saved sub-steps and the checks done.
  const completed = useMemo<ReadonlySet<string>>(
    () => new Set([...savedSteps, ...doneCheckSteps(verification)]),
    [savedSteps, verification],
  )
  // What the worker may go past: with the gate off, every check.
  const passable = useMemo<ReadonlySet<string>>(
    () =>
      new Set([
        ...savedSteps,
        ...passableCheckSteps(verification, checkSettings),
      ]),
    [checkSettings, savedSteps, verification],
  )

  const retryLoad = useCallback(() => {
    void refetch()
  }, [refetch])

  const account = useMemo<WorkerSetupAccountState>(
    () => ({
      avatarUrl: me?.profile?.avatarUrl?.trim() || null,
      phoneVerified: isPhoneVerified(me),
      emailVerified: isEmailVerified(me),
    }),
    [me],
  )

  /** Every screen change goes through here: the headline starts from its suggestion. */
  const showScreen = useCallback(
    (next: WorkerSetupScreenId) => {
      setScreen(next)
      if (next === 'profile') {
        setForm((current) => prefillHeadline(current, t))
      }
      setFieldErrors({})
      setSaveError(null)
    },
    [t],
  )

  const onHydrationRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || hydratedRef.current || loading || !data?.me) return
      hydratedRef.current = true
      const record = data.me
      const saved = new Set(record.worker?.setupProgress?.completedSubSteps)
      const settings = data.workerVerificationSettings ?? NO_CHECK_SETTINGS
      const checks = record.worker?.verification ?? null
      const isWorker = Boolean(record.worker?.setupProgress?.isComplete)
      const visitFlow = workerSetupFlow({
        settings,
        isWorker,
        checksComplete: Boolean(checks?.complete),
        asked: searchParams.get('checks') === '1',
      })
      const startFlow = visitFlow === 'none' ? 'profile' : visitFlow
      // The checks alone open at the first one not done (all done: the first).
      const start =
        startFlow !== 'checks'
          ? resumeScreen(
              new Set([...saved, ...passableCheckSteps(checks, settings)]),
              startFlow,
            )
          : checks?.complete
            ? 'identity'
            : resumeScreen(new Set(doneCheckSteps(checks)), 'checks')
      setSavedSteps(saved)
      setCheckSettings(settings)
      setVerification(checks)
      setFlow(startFlow)
      setScreen(start)
      setForm(
        start === 'profile'
          ? prefillHeadline(formStateFromMeWorkerSetup(record), t)
          : formStateFromMeWorkerSetup(record),
      )
      setMe(mergeMeWorkerSetupQuery(me, record))
      if (isWorker && visitFlow === 'none') {
        // Workers edit on /profile; a ?next (e.g. a task to quote) wins.
        setComplete(true)
        router.replace(localize(nextPath ?? '/profile'))
      }
      setHydrated(true)
    },
    [data, loading, localize, me, nextPath, router, searchParams, setMe, t],
  )

  const clearErrors = useCallback((fields: readonly string[]) => {
    setFieldErrors((current) =>
      fields.some((field) => field in current)
        ? Object.fromEntries(
            Object.entries(current).filter(
              ([field]) => !fields.includes(field),
            ),
          )
        : current,
    )
  }, [])

  const patchForm = useCallback(
    (patch: Partial<WorkerSetupFormState>) => {
      setForm((current) => ({ ...current, ...patch }))
      clearErrors(Object.keys(patch))
      setSaveError(null)
    },
    [clearErrors],
  )

  const checkUnlocked = useCallback(
    (target: WorkerSetupScreenId) =>
      isScreenUnlocked(target, screen, passable, flow),
    [flow, passable, screen],
  )

  const goToScreen = useCallback(
    (target: WorkerSetupScreenId) => {
      if (savingRef.current || !checkUnlocked(target)) return
      showScreen(target)
    },
    [checkUnlocked, showScreen],
  )

  const goBack = useCallback(() => {
    const previous = previousScreen(screen, flow)
    if (previous && !savingRef.current) showScreen(previous)
  }, [flow, screen, showScreen])

  const showProblems = useCallback((errors: WorkerSetupFieldErrors) => {
    setFieldErrors(errors)
    setProblemCount((count) => count + 1)
  }, [])

  const saveAndContinue = useCallback(async () => {
    if (savingRef.current || photoStage) return
    const errors = isCheckScreen(screen)
      ? validateCheckScreen(screen, form, [...passable])
      : validateWorkerSetupScreen(screen, form, account)
    if (Object.keys(errors).length > 0) {
      showProblems(errors)
      return
    }

    savingRef.current = true
    setIsSaving(true)
    setFieldErrors({})
    setSaveError(null)
    let subStep: string = screen
    try {
      let formForSave = form
      if (screen === 'area') {
        const resolved = await resolveWorkerSetupLocation(form)
        if (!resolved) {
          showProblems({ locationName: 'areaNotFound' })
          return
        }
        formForSave = { ...form, ...resolved.formPatch }
        setForm(formForSave)
      }

      if (isCheckScreen(screen)) {
        // A check: send what was typed or asked for (else nothing), then on.
        const rightToWork =
          screen === 'rightToWork'
            ? rightToWorkToSend(form, verification?.rightToWork)
            : null
        if (rightToWork?.method === 'SHARE_CODE') {
          const result = await submitShareCode({
            variables: { shareCode: rightToWork.shareCode },
          })
          const next = result.data?.submitWorkerRightToWorkShareCode
          if (!next?.verification) throw new Error('No verification')
          setVerification(next.verification)
          setForm((current) => ({ ...current, shareCode: '' }))
        }
        if (rightToWork?.method === 'MANUAL_PASSPORT') {
          const result = await requestPassportCheck()
          const next = result.data?.requestWorkerManualRightToWorkCheck
          if (!next?.verification) throw new Error('No verification')
          setVerification(next.verification)
          setForm((current) => ({ ...current, shareCode: '' }))
          // An admin gets in touch, so say so before the next screen opens.
          showAppToast({
            title: t.checks.rightToWork.passportRequestedTitle,
            description: t.checks.rightToWork.passportRequestedBody,
            type: 'success',
          })
        }
        if (screen === 'taxDetails' && form.taxValue.trim()) {
          const result = await saveTaxDetails({
            variables: {
              input: { kind: form.taxKind, value: form.taxValue.trim() },
            },
          })
          const next = result.data?.setWorkerTaxDetails
          if (!next?.verification) throw new Error('No verification')
          setVerification(next.verification)
          setForm((current) => ({ ...current, taxValue: '' }))
        }
        const following = nextScreen(screen, flow)
        if (following) {
          showScreen(following)
          return
        }
        // The checks alone, for someone already a worker: back where they came from.
        showAppToast({ title: t.checks.savedTitle, type: 'success' })
        setComplete(true)
        router.replace(localize(nextPath ?? '/profile'))
        return
      }

      let saved: SavedWorker | null = null
      for (const step of workerSetupScreen(screen).subSteps) {
        subStep = step
        const result = await saveStep({
          variables: {
            input: {
              subStep: step,
              ...buildSavePayload(step, formForSave),
            } as SaveWorkerSetupStepInput,
          },
        })
        saved = result.data?.saveWorkerSetupStep ?? null
        if (!saved?.setupProgress) throw new Error('No setup progress')
      }
      if (!saved?.setupProgress) throw new Error('No setup progress')

      setSavedSteps(new Set(saved.setupProgress.completedSubSteps))
      if (saved.verification) setVerification(saved.verification)
      if (me) setMe(mergeSaveWorkerSetupIntoMe(me, saved))

      if (screen !== 'review') {
        showScreen(nextScreen(screen, flow) ?? 'review')
        return
      }
      if (saved.setupProgress.isComplete) {
        trackFlowSucceeded(EVENTS.worker_setup_success, {
          is_new_worker: true,
        })
        // Quoting also needs a verified email (the quote page asks for it).
        showAppToast({
          title: t.completeTitle,
          description: account.emailVerified
            ? t.completeBody
            : t.completeBodyVerifyEmail,
          type: 'success',
        })
        setComplete(true)
        router.replace(localize(exitHref))
      }
    } catch (failure: unknown) {
      trackFlowFailed(EVENTS.worker_setup_fail, failure, {
        flow: 'worker_setup',
        action: isCheckScreen(screen)
          ? 'saveWorkerCheck'
          : 'saveWorkerSetupStep',
        operation: 'SaveWorkerSetupStep',
        route: '/worker/setup',
        extra: { screen, sub_step: subStep },
      })
      setSaveError(workerSetupErrorMessage(failure, t))
    } finally {
      savingRef.current = false
      setIsSaving(false)
    }
  }, [
    account,
    exitHref,
    flow,
    form,
    localize,
    me,
    nextPath,
    passable,
    photoStage,
    requestPassportCheck,
    router,
    saveStep,
    saveTaxDetails,
    screen,
    submitShareCode,
    setMe,
    showProblems,
    showScreen,
    t,
    verification,
  ])

  const headingRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node || focusedScreenRef.current === screen) return
      // Not on first load: focus stays where the page put it.
      const isFirst = focusedScreenRef.current === null
      focusedScreenRef.current = screen
      if (!isFirst) node.focus()
    },
    [screen],
  )

  const contentRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (node && problemCount > 0) showFirstProblem(node)
    },
    [problemCount],
  )

  const status: WorkerSetupStatus = !hydrated
    ? error && !loading
      ? 'error'
      : 'loading'
    : complete
      ? 'complete'
      : 'ready'

  const value = useMemo<WorkerSetupContextValue>(
    () => ({
      status,
      retryLoad,
      account,
      form,
      screen,
      flow,
      completed,
      checkSettings,
      verification,
      isSaving,
      photoStage,
      setPhotoStage,
      fieldErrors,
      saveError,
      patchForm,
      clearErrors,
      goToScreen,
      goBack,
      saveAndContinue,
      isScreenUnlocked: checkUnlocked,
      exitHref,
      headingRef,
      contentRef,
    }),
    [
      account,
      checkSettings,
      checkUnlocked,
      clearErrors,
      completed,
      flow,
      verification,
      contentRef,
      exitHref,
      fieldErrors,
      form,
      goBack,
      goToScreen,
      headingRef,
      isSaving,
      patchForm,
      photoStage,
      retryLoad,
      saveAndContinue,
      saveError,
      screen,
      status,
    ],
  )

  return (
    <WorkerSetupContext.Provider value={value}>
      <div ref={onHydrationRef} hidden aria-hidden />
      {children}
    </WorkerSetupContext.Provider>
  )
}
