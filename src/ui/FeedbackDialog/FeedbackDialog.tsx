'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type ReactNode, useCallback } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { useI11n } from '@/i18n/useI11n'

import { FormField } from '../FormField/FormField'
import { FormStack } from '../FormStack/FormStack'
import { Input } from '../Input/Input'
import { Modal } from '../Modal/Modal'
import { focusFirstInvalid } from '../Modal/focusFirstInvalid'
import { Select } from '../Select/Select'
import { CountedTextarea } from '../Textarea/CountedTextarea'
import { StarRatingInput } from './StarRatingInput'
import {
  FEEDBACK_CATEGORY_VALUES,
  FEEDBACK_FORM_DEFAULTS,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_NAME_MAX,
  type FeedbackCategoryValue,
  type FeedbackFormValues,
  feedbackFormSchema,
} from './feedbackFormSchema'
import bag from './i11n.json'

export type FeedbackDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: FeedbackFormValues) => Promise<boolean>
  submitting?: boolean
  submitError?: ReactNode
  /** Send was pressed with a wrong field: the last `submitError` is over. */
  onInvalid?: () => void
  defaultEmail?: string
  defaultName?: string
  emailLocked?: boolean
}

function fieldError(
  message: string | undefined,
  fallback: string,
): string | undefined {
  return message ? fallback : undefined
}

export function FeedbackDialog({
  open,
  onOpenChange,
  onSubmit,
  submitting = false,
  submitError,
  onInvalid,
  defaultEmail = '',
  defaultName = '',
  emailLocked = false,
}: FeedbackDialogProps) {
  const t = useI11n(bag)
  const form = useForm<FeedbackFormValues>({
    resolver: zodResolver(feedbackFormSchema),
    defaultValues: {
      ...FEEDBACK_FORM_DEFAULTS,
      email: defaultEmail,
      name: defaultName,
    },
    // It goes by the order fields register in, and knows no rating:
    // `focusFirstInvalid` goes by the screen.
    shouldFocusError: false,
  })

  const category = form.watch('category')
  const rating = form.watch('rating')
  const ratingRequired = category === 'RATING'

  const resetForm = useCallback(() => {
    form.reset({
      ...FEEDBACK_FORM_DEFAULTS,
      email: defaultEmail,
      name: defaultName,
    })
  }, [defaultEmail, defaultName, form])

  const handleSubmit = useCallback(
    async (values: FeedbackFormValues) => {
      if (submitting) return
      const ok = await onSubmit(values)
      if (ok === false) return
      resetForm()
      onOpenChange(false)
    },
    [onOpenChange, onSubmit, resetForm, submitting],
  )

  const categoryError = form.formState.errors.category
    ? t.categoryRequired
    : undefined
  const messageError = fieldError(
    form.formState.errors.message?.message,
    t.messageRequired,
  )
  const emailError = form.formState.errors.email
    ? form.formState.errors.email.message?.includes('valid')
      ? t.emailInvalid
      : t.emailRequired
    : undefined
  const ratingError = form.formState.errors.rating
    ? t.ratingRequired
    : undefined

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm()
        onOpenChange(next)
      }}
      title={t.title}
      description={t.description}
      sheetOnPhones
      cancelLabel={t.cancel}
      submitLabel={t.submit}
      submitLoading={submitting}
      submitDisabled={submitting}
      error={submitError}
      onSubmit={(element) =>
        void form.handleSubmit(handleSubmit, () => {
          onInvalid?.()
          focusFirstInvalid(element)
        })()
      }
    >
      <FormStack>
        <FormField label={t.categoryLabel} required errorText={categoryError}>
          <Select {...form.register('category')}>
            {FEEDBACK_CATEGORY_VALUES.map((value) => (
              <option key={value} value={value}>
                {t.categories[value as FeedbackCategoryValue]}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          label={t.ratingLabel}
          required={ratingRequired}
          helperText={ratingRequired ? undefined : t.ratingHelper}
          errorText={ratingError}
        >
          <StarRatingInput
            aria-label={t.ratingLabel}
            value={rating}
            disabled={submitting}
            onChange={(next) =>
              form.setValue('rating', next, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        </FormField>
        <FormField label={t.messageLabel} required errorText={messageError}>
          <Controller
            control={form.control}
            name="message"
            render={({ field }) => (
              <CountedTextarea
                {...field}
                placeholder={t.messagePlaceholder}
                maxLength={FEEDBACK_MESSAGE_MAX}
                minH="120px"
              />
            )}
          />
        </FormField>
        <FormField label={t.nameLabel}>
          <Input
            {...form.register('name')}
            autoComplete="name"
            maxLength={FEEDBACK_NAME_MAX}
          />
        </FormField>
        <FormField
          label={t.emailLabel}
          required
          errorText={emailError}
          helperText={emailLocked ? t.emailLockedHint : t.emailGuestHint}
        >
          <Input
            {...form.register('email')}
            type="email"
            autoComplete="email"
            readOnly={emailLocked}
          />
        </FormField>
      </FormStack>
    </Modal>
  )
}
