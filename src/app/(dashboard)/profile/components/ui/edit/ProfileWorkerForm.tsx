'use client'

import { useApolloClient, useMutation } from '@apollo/client/react'
import { type TaskPaymentMethod, WorkerPublishState } from '@codegen/schema'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'

import { useUserStore } from '@/app/(auth)/store/user'
import {
  WorkerSetupBioComposer,
  WorkerSetupCategoryTiles,
  WorkerSetupPortfolioInput,
  WorkerSetupQualificationsInput,
  WorkerSetupSkillsInput,
} from '@/app/(stepflow)/worker/setup/components'
import {
  type WorkerTradeSlug,
  categoryEnumFromSlug,
  categorySkills,
  categorySlugFromEnum,
} from '@/app/(stepflow)/worker/setup/helpers/workerSetupCategories'
import { workerSetupErrorMessage } from '@/app/(stepflow)/worker/setup/helpers/workerSetupErrors'
import { HEADLINE_MAX_CHARS } from '@/app/(stepflow)/worker/setup/helpers/workerSetupValidation'
import setupBag from '@/app/(stepflow)/worker/setup/i11n.json'
import {
  TASK_PAYMENT_METHODS,
  orderedPaymentMethods,
  taskPaymentBag,
} from '@/app/(task)/helpers/taskPayment/taskPayment'
import { useI11n } from '@/i18n/useI11n'
import { FormErrorText } from '@/ui/FormField/FormErrorText'
import { errorLineProps } from '@/ui/Modal/errorLineProps'
import { focusFirstInvalid } from '@/ui/Modal/focusFirstInvalid'
import { errorSayer, useDialogError } from '@/ui/Modal/useDialogError'
import { EVENTS, trackFlowFailed, trackFlowSucceeded } from '@/utils/analytics'
import { showAppToast } from '@/utils/appToast'
import {
  Button,
  CheckButtonGroup,
  DrawerBar,
  FormField,
  FormRow,
  FormStack,
  Input,
} from '@ui'

import SetWorkerPaymentMethods from '../../../graphql/SetWorkerPaymentMethods.gql'
import SetWorkerTitle from '../../../graphql/SetWorkerTitle.gql'
import {
  WorkerProfileSaveError,
  saveWorkerProfileForm,
} from '../../../helpers/saveWorkerProfileForm'
import bag from '../../../i11n.json'
import {
  type WorkerFormValues,
  createWorkerFormSchema,
  workerFormValuesFromMe,
} from '../../../workerFormSchema'
import { WorkerTitleField } from './WorkerTitleField'

/** The title didn't save (the profile, if changed, did). */
class WorkerTitleSaveError extends Error {}

/** The payment methods didn't save (what came before them did). */
class WorkerPaymentSaveError extends Error {}

/**
 * Edit a finished worker profile (the Profile drawer). Unfinished workers
 * edit in worker setup; the worker card only offers Edit once it's live.
 */
export function ProfileWorkerForm({
  onCancel,
  onSaved,
}: {
  onCancel?: () => void
  onSaved?: () => void
}) {
  const { workerForm: t, editor } = useI11n(bag)
  const setup = useI11n(setupBag)
  const trades = setup.trades
  const me = useUserStore((s) => s.me)
  const setMe = useUserStore((s) => s.setMe)
  const getUser = useUserStore((s) => s.getUser)
  const client = useApolloClient()
  const [saving, setSaving] = useState(false)
  // Save waits for portfolio photos that are still uploading (FE-548).
  const [photosUploading, setPhotosUploading] = useState(false)
  // Said by the Save button. Closing the drawer takes this form off the page,
  // and what was read there is not repeated.
  const failure = useDialogError(true, { popUpIfRemoved: false })
  // BE-130: the title saves on its own (setWorkerTitle), after the profile.
  const savedTitle = categorySlugFromEnum(me?.worker?.titleChoice)
  const [title, setTitle] = useState<WorkerTradeSlug | ''>(savedTitle)
  // A new saved title (after a save or a refresh) is the field's new start.
  useEffect(() => setTitle(savedTitle), [savedTitle])
  const titleDirty = title !== savedTitle
  const titleLocked = !me?.membership?.hasPro
  const [setWorkerTitle] = useMutation(SetWorkerTitle)
  // BE-155: how the worker prefers to be paid, saved on its own like the
  // title. Each new invoice starts with these; only the worker sees them.
  const paymentCopy = useI11n(taskPaymentBag)
  const savedPayment = useMemo(
    () => orderedPaymentMethods(me?.worker?.preferredPaymentMethods),
    [me?.worker?.preferredPaymentMethods],
  )
  const [payment, setPayment] = useState<TaskPaymentMethod[]>(savedPayment)
  useEffect(() => setPayment(savedPayment), [savedPayment])
  const paymentDirty = payment.join() !== savedPayment.join()
  const [setWorkerPaymentMethods] = useMutation(SetWorkerPaymentMethods)
  const schema = useMemo(() => createWorkerFormSchema(t.errors), [t.errors])

  const formValues = useMemo(
    () => (me ? workerFormValuesFromMe(me) : null),
    [me],
  )

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<WorkerFormValues>({
    resolver: zodResolver(schema),
    values: formValues ?? undefined,
    // It knows only the plain inputs: `focusFirstInvalid` finds any field.
    shouldFocusError: false,
  })

  if (!me?.worker?.id || !formValues) return null

  const onSubmit = async (values: WorkerFormValues) => {
    // Enter in a field while photos upload: wait, as the Save button does.
    if (photosUploading) return
    const sayError = errorSayer()
    setSaving(true)
    try {
      if (isDirty) {
        await saveWorkerProfileForm(client, values, me, setMe)
        reset(values)
      }
      if (titleDirty && !titleLocked) {
        try {
          await setWorkerTitle({
            variables: { title: categoryEnumFromSlug(title) ?? null },
          })
        } catch {
          throw new WorkerTitleSaveError()
        }
      }
      if (paymentDirty) {
        try {
          await setWorkerPaymentMethods({ variables: { methods: payment } })
        } catch {
          throw new WorkerPaymentSaveError()
        }
      }
      await getUser()
      trackFlowSucceeded(EVENTS.profile_update_success, {
        section: 'worker',
      })
      showAppToast({ title: t.saved })
      onSaved?.()
    } catch (error: unknown) {
      trackFlowFailed(EVENTS.profile_update_fail, error, {
        flow: 'profile_update',
        action: 'saveWorkerProfileForm',
        operation:
          me.worker?.publishState === WorkerPublishState.Draft
            ? 'SaveWorkerSetupStep'
            : 'UpdateWorkerProfile',
        route: '/profile',
        extra: { section: 'worker' },
      })
      // Each API code in this page's language (worker setup's copy); the
      // editor's own line for a draft, and "couldn't save" for the rest.
      const message =
        error instanceof WorkerTitleSaveError
          ? t.title.saveFailed
          : error instanceof WorkerPaymentSaveError
            ? t.payment.saveFailed
            : error instanceof WorkerProfileSaveError
              ? setup.serverErrors[error.code]
              : workerSetupErrorMessage(error, {
                  ...setup,
                  saveFailed: t.saveFailed,
                  serverErrors: {
                    ...setup.serverErrors,
                    WORKER_SETUP_INCOMPLETE: t.setupIncomplete,
                  },
                })
      sayError(message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      id="profile-worker"
      onSubmit={(event) => {
        const form = event.currentTarget
        void handleSubmit(
          (values) => failure.run(() => onSubmit(values)),
          () => {
            failure.clear()
            focusFirstInvalid(form)
          },
        )(event)
      }}
      noValidate
    >
      <FormStack>
        <FormField
          label={t.legalName}
          helperText={t.legalNameHelp}
          errorText={errors.legalName?.message}
        >
          <Input
            {...register('legalName')}
            placeholder={t.legalNamePlaceholder}
          />
        </FormField>

        <FormField
          label={t.headline}
          helperText={t.headlineHelp}
          errorText={errors.tagline?.message}
        >
          <Input
            {...register('tagline')}
            placeholder={t.headlinePlaceholder}
            maxLength={HEADLINE_MAX_CHARS}
          />
        </FormField>

        <WorkerSetupBioComposer
          value={watch('bio')}
          onChange={(bio) =>
            setValue('bio', bio, { shouldDirty: true, shouldValidate: true })
          }
          errorText={errors.bio?.message}
        />

        <WorkerSetupCategoryTiles
          label={t.category}
          helperText={t.categoryHelp}
          errorText={errors.primaryCategory?.message}
          value={watch('primaryCategory')}
          onChange={(slug) =>
            setValue('primaryCategory', slug, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />

        <WorkerTitleField
          value={title}
          onChange={setTitle}
          locked={titleLocked}
          trades={trades}
          copy={t.title}
        />

        <WorkerSetupSkillsInput
          value={watch('skills')}
          onChange={(skills) =>
            setValue('skills', skills, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
          suggestions={categorySkills(watch('primaryCategory'), trades)}
          errorText={errors.skills?.message}
        />

        {/* Years and radius: side by side where there is room. */}
        <FormRow stacksWhenNarrow>
          <FormField
            label={t.years}
            errorText={errors.yearsExperience?.message}
          >
            <Input
              {...register('yearsExperience')}
              inputMode="numeric"
              placeholder="3"
            />
          </FormField>
          <FormField
            label={t.radius}
            helperText={t.optional}
            errorText={errors.travelRadiusMiles?.message}
          >
            <Input
              {...register('travelRadiusMiles')}
              inputMode="decimal"
              placeholder="10"
            />
          </FormField>
        </FormRow>

        <WorkerSetupQualificationsInput
          value={watch('qualifications')}
          onChange={(qualifications) =>
            setValue('qualifications', qualifications, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />

        <FormField
          label={t.area}
          helperText={t.areaHelp}
          errorText={errors.locationName?.message}
        >
          <Input
            {...register('locationName')}
            onChange={(e) => {
              setValue('locationName', e.target.value, { shouldDirty: true })
              setValue('locationLat', null, { shouldDirty: true })
              setValue('locationLng', null, { shouldDirty: true })
            }}
            placeholder={t.areaPlaceholder}
          />
        </FormField>

        <CheckButtonGroup
          label={t.payment.label}
          helperText={t.payment.help}
          values={payment}
          options={TASK_PAYMENT_METHODS.map((method) => ({
            value: method,
            label: paymentCopy.method[method],
          }))}
          onChange={(methods) => setPayment(methods as TaskPaymentMethod[])}
        />

        <WorkerSetupPortfolioInput
          errorText={errors.portfolioUrls?.message}
          onUploadingChange={setPhotosUploading}
          value={watch('portfolioUrls')}
          onChange={(portfolioUrls) =>
            setValue('portfolioUrls', portfolioUrls, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />

        <DrawerBar
          {...errorLineProps(failure.error)}
          pt={failure.error ? 'form.alternativesGap' : undefined}
        >
          {/* Inside the pinned bar: in view from anywhere in the form. */}
          {failure.error ? (
            <FormErrorText w="full">{failure.error}</FormErrorText>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="form"
            onClick={() => {
              reset(formValues)
              setTitle(savedTitle)
              setPayment(savedPayment)
              onCancel?.()
            }}
            disabled={saving}
          >
            {editor.cancel}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="form"
            loading={saving || isSubmitting || photosUploading}
            disabled={
              !isDirty && !titleDirty && !paymentDirty && !photosUploading
            }
          >
            {editor.save}
          </Button>
        </DrawerBar>
      </FormStack>
    </form>
  )
}
