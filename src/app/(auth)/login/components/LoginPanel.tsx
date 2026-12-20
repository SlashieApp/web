'use client'

import { Box, HStack, Stack, chakra } from '@chakra-ui/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'

import authBag from '@/app/(auth)/components/i11n.json'
import { AppleAuthButton } from '@/app/(auth)/components/ui/AppleAuthButton'
import { AuthAlert } from '@/app/(auth)/components/ui/AuthAlert'
import { AuthCard } from '@/app/(auth)/components/ui/AuthCard'
import {
  AuthCheckbox,
  EmailInput,
  PasswordInput,
} from '@/app/(auth)/components/ui/AuthFields'
import { AuthSocialRow } from '@/app/(auth)/components/ui/AuthSocialRow'
import { GoogleAuthButton } from '@/app/(auth)/components/ui/GoogleAuthButton'
import { TurnstileField } from '@/app/(auth)/components/ui/TurnstileField'
import {
  type DeletionNotice,
  formatDeletionDate,
} from '@/app/(auth)/helpers/accountDeletion'
import { stashResetEmail } from '@/app/(auth)/helpers/resetEmailHandoff'
import { isSocialAuthConfigured } from '@/app/(auth)/helpers/socialAuthConfig'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import {
  hitAreaGrowth,
  hitAreaLabel,
  hitAreaLinkFocusRing,
} from '@/theme/styles'
import { Button, FormField, FormStack, Link, Reveal } from '@ui'

import bag from '../i11n.json'
import {
  type LoginFormValues,
  type LoginValidationKey,
  loginFormSchema,
} from '../loginFormSchema'
import { LOGIN_VIEWS, type LoginMessage, type LoginView } from '../views'

/** "Forgot password?" is one 20px line, like the checkbox row beside it. */
const FORGOT_LINK_HEIGHT = 20

export type LoginPanelProps = {
  /** A form view (`LOGIN_VIEWS[view].form`). */
  view: LoginView
  /** The last failed attempt, if any. */
  message: LoginMessage | null
  /** Account notice from the link (deletion scheduled, restore). */
  notice: DeletionNotice | null
  /** Countdown for `waitToRetry`. */
  retryInSeconds: number
  submitting: boolean
  /** The security check has a token. */
  securitySolved: boolean
  securityResetSignal: number
  onSecurityToken: (token: string | null) => void
  /** Validated return path, carried to Google and Apple. */
  next: string | null
  registerHref: string
  defaultValues: Pick<LoginFormValues, 'email' | 'password'>
  onSubmit: (values: LoginFormValues) => void
}

/**
 * The sign-in form: renders the view's config, no state logic of its own.
 * Top to bottom (FE-668): the account notice, Email, Password, "Keep me
 * signed in" and "Forgot password?" on one row, the security check, the
 * message and the main button, then Google and Apple with the consent line.
 */
export function LoginPanel({
  view,
  message,
  notice,
  retryInSeconds,
  submitting,
  securitySolved,
  securityResetSignal,
  onSecurityToken,
  next,
  registerHref,
  defaultValues,
  onSubmit,
}: LoginPanelProps) {
  const t = useI11n(bag)
  const shared = useI11n(authBag)
  const locale = useLocale()
  const config = LOGIN_VIEWS[view]
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { ...defaultValues, rememberMe: false },
  })
  const emailValue = useWatch({ control, name: 'email', defaultValue: '' })
  const fieldError = (key: string | undefined) =>
    key ? t.validation[key as LoginValidationKey] : undefined

  const waiting = config.primaryAction === 'waitToRetry'
  const disabled =
    waiting || (config.primaryAction === 'logInAfterCheck' && !securitySolved)
  const messageText =
    message === 'invalidCredentials' || message === 'failed'
      ? t.messages[message]
      : message
        ? shared.messages[message]
        : null

  const noticeText = !notice
    ? null
    : notice.kind === 'restore'
      ? t.restoreNotice
      : notice.date
        ? formatMessage(t.deletionScheduled, {
            // Midday UTC so the day doesn't shift across time zones.
            date: formatDeletionDate(`${notice.date}T12:00:00Z`, locale),
          })
        : t.deletionScheduledNoDate

  const social = isSocialAuthConfigured()

  return (
    <AuthCard
      title={t.title}
      description={t.description}
      footer={
        <>
          {t.registerPrompt}{' '}
          <Link href={registerHref} fontWeight={500} color="text.link">
            {t.registerLink}
          </Link>
        </>
      }
    >
      {/* FE-668: the form first, its fields on show from the start, then
          "Or continue with" and Google and Apple as round icon buttons
          (FE-481 spacing: the divider owns its 24 either side). */}
      <Box w="full">
        {noticeText ? (
          <Box mb="form.fieldGap">
            <AuthAlert tone="info">{noticeText}</AuthAlert>
          </Box>
        ) : null}
        <Box asChild w="full">
          <form
            method="post"
            onSubmit={handleSubmit((values) => {
              if (!disabled) onSubmit(values)
            })}
            noValidate
          >
            <FormStack>
              {/* Underline fields name themselves with an icon and a
                  placeholder; the label is kept for assistive technology. */}
              <FormField
                label={t.emailLabel}
                labelHidden
                errorText={fieldError(errors.email?.message)}
              >
                <EmailInput
                  variant="underline"
                  placeholder={t.emailLabel}
                  autoComplete="username"
                  {...register('email')}
                />
              </FormField>

              <FormField
                label={t.passwordLabel}
                labelHidden
                errorText={fieldError(errors.password?.message)}
              >
                <PasswordInput
                  variant="underline"
                  placeholder={t.passwordLabel}
                  autoComplete="current-password"
                  {...register('password')}
                />
              </FormField>

              {/* One row: "Keep me signed in" at the left, "Forgot
                  password?" at the right. Each is one 20px line with a 44
                  target that grows into the gaps around the row. On a very
                  narrow screen the link wraps under the box, still at the
                  right. */}
              <HStack
                justify="space-between"
                align="flex-start"
                columnGap={4}
                rowGap="form.fieldGap"
                flexWrap="wrap"
                w="full"
                data-login-options=""
              >
                <Controller
                  name="rememberMe"
                  control={control}
                  render={({ field }) => (
                    <AuthCheckbox
                      name={field.name}
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      inputRef={field.ref}
                      label={t.remember}
                    />
                  )}
                />
                <Link
                  href="/forgot-password"
                  display="block"
                  ml="auto"
                  fontSize="sm"
                  lineHeight={`${FORGOT_LINK_HEIGHT}px`}
                  fontWeight={500}
                  color="text.link"
                  onClick={() => stashResetEmail(emailValue ?? '')}
                  // 44 to tap, reaching evenly into the gaps above and
                  // below the row; the keyboard ring hugs the text.
                  {...hitAreaGrowth(FORGOT_LINK_HEIGHT)}
                  {...hitAreaLinkFocusRing}
                >
                  <chakra.span {...hitAreaLabel}>
                    {t.forgotPassword}
                  </chakra.span>
                </Link>
              </HStack>

              {config.securityCheck ? (
                <TurnstileField
                  onTokenChange={onSecurityToken}
                  resetSignal={securityResetSignal}
                />
              ) : null}

              {/* The message slides open above the button (motion group A,
                  Ryan 22 Nov). Its 20 is inside its fold, so the pair is
                  one slot of the form and nothing jumps. */}
              <Stack gap={0} w="full">
                <Reveal open={Boolean(messageText)} spaceBelow="form.fieldGap">
                  <AuthAlert>{messageText}</AuthAlert>
                </Reveal>
                <Button
                  type="submit"
                  loading={submitting}
                  disabled={disabled}
                  w="full"
                  size="form"
                >
                  {waiting
                    ? formatMessage(shared.tryAgainIn, {
                        seconds: retryInSeconds,
                      })
                    : t.submit}
                </Button>
              </Stack>
            </FormStack>
          </form>
        </Box>
        {/* FE-570 (Ryan 15 Nov): Google and Apple make an account for
            someone new here too, so they send the consent, and its line
            sits under them (Ryan 20 Dec). Email log in never makes an
            account. */}
        {social ? (
          <AuthSocialRow consent>
            <GoogleAuthButton next={next} consent round />
            <AppleAuthButton next={next} consent round />
          </AuthSocialRow>
        ) : null}
      </Box>
    </AuthCard>
  )
}
