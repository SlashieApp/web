'use client'

import { useMutation } from '@apollo/client/react'
import { Box, Stack } from '@chakra-ui/react'
import type { RegisterMutation } from '@codegen/schema'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import authBag from '@/app/(auth)/components/i11n.json'
import { AppleAuthButton } from '@/app/(auth)/components/ui/AppleAuthButton'
import { AuthAlert } from '@/app/(auth)/components/ui/AuthAlert'
import { AuthCard } from '@/app/(auth)/components/ui/AuthCard'
import {
  AuthCheckbox,
  EmailInput,
  NameInput,
  PasswordInput,
} from '@/app/(auth)/components/ui/AuthFields'
import { AuthSocialRow } from '@/app/(auth)/components/ui/AuthSocialRow'
import { ConsentLine } from '@/app/(auth)/components/ui/ConsentLine'
import { GoogleAuthButton } from '@/app/(auth)/components/ui/GoogleAuthButton'
import { TurnstileField } from '@/app/(auth)/components/ui/TurnstileField'
import { parseAuthAbuseError } from '@/app/(auth)/helpers/authAbuseErrors'
import {
  clearRegisterFailCount,
  getRegisterFailCount,
  incrementRegisterFailCount,
} from '@/app/(auth)/helpers/authFailCount'
import {
  type AuthCommonMessage,
  commonAuthMessage,
} from '@/app/(auth)/helpers/authMessages'
import { authSwitchHref } from '@/app/(auth)/helpers/authRedirect'
import { captchaMutationContext } from '@/app/(auth)/helpers/captchaMutationContext'
import { isSocialAuthConfigured } from '@/app/(auth)/helpers/socialAuthConfig'
import { useCooldownSeconds } from '@/app/(auth)/helpers/useCooldownSeconds'
import { useProgressiveCaptcha } from '@/app/(auth)/helpers/useProgressiveCaptcha'
import { useUserStore } from '@/app/(auth)/store/user'
import UpdateMySettings from '@/app/(dashboard)/account/graphql/UpdateMySettings.gql'
import { signUpConsent } from '@/content/legal/termsVersion'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { EVENTS, trackFlowFailed, trackFlowSucceeded } from '@/utils/analytics'
import { setAuthToken } from '@/utils/auth'
import { getGraphQLErrorCode } from '@/utils/graphqlErrors'
import { Button, FormField, FormStack, Link, Reveal } from '@ui'

import Register from '../graphql/Register.gql'
import bag from '../i11n.json'
import {
  type RegisterFormValues,
  type RegisterValidationKey,
  registerFormSchema,
} from '../registerFormSchema'

type RegisterMessage =
  | 'emailTaken'
  | 'weakPassword'
  | 'failed'
  | AuthCommonMessage

function registerMessageFor(error: unknown): RegisterMessage {
  const code = getGraphQLErrorCode(error)
  if (code === 'EMAIL_ALREADY_REGISTERED') return 'emailTaken'
  if (code === 'WEAK_PASSWORD') return 'weakPassword'
  return commonAuthMessage(error) ?? 'failed'
}

/**
 * /register (FE-668), top to bottom: Full name, Email, Password and Confirm
 * password, the security check when asked for, the consent line and the
 * optional marketing box right above the main button, then "Or continue
 * with" and Google and Apple as round icon buttons. Going on by any of the
 * three ways sends the consent the line states (BE-128).
 */
export function RegisterScreen() {
  const t = useI11n(bag)
  const shared = useI11n(authBag)
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = searchParams.get('next')
  const getUser = useUserStore((s) => s.getUser)
  const [message, setMessage] = useState<RegisterMessage | null>(null)
  const [leaving, setLeaving] = useState(false)
  const captcha = useProgressiveCaptcha({
    initialFailCount: getRegisterFailCount(),
  })
  const { seconds: retryInSeconds, startCooldown } = useCooldownSeconds()

  const {
    register: registerField,
    handleSubmit,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      marketingOptIn: false,
    },
  })
  const fieldError = (key: string | undefined) =>
    key ? t.validation[key as RegisterValidationKey] : undefined

  const marketingOptIn = watch('marketingOptIn')
  const [updateSettings] = useMutation(UpdateMySettings)
  const [registerMutation] = useMutation<RegisterMutation>(Register)

  /** BE-65: accounts start opted out; apply an explicit opt-in once signed in. */
  const applyMarketingOptIn = async () => {
    if (!marketingOptIn) return
    try {
      await updateSettings({ variables: { input: { marketingEmails: true } } })
    } catch {
      // Best effort: the toggle on Account settings stays available.
    }
  }

  const waiting = retryInSeconds > 0
  const checkPending = captcha.requiresCaptcha && !captcha.token

  const onValid = async (data: RegisterFormValues) => {
    setMessage(null)
    if (waiting || checkPending) return

    const hadCaptcha = captcha.requiresCaptcha
    const failCountAtSubmit = captcha.failCount
    try {
      const res = await registerMutation({
        variables: {
          email: data.email,
          password: data.password,
          name: data.fullName.trim() || undefined,
          consent: signUpConsent(),
        },
        context: captchaMutationContext(captcha.token),
      })
      const token = res.data?.register?.token
      if (!token) {
        throw new Error(
          'Registration succeeded but no session token was returned.',
        )
      }

      setAuthToken(token)
      await getUser()
      await applyMarketingOptIn()
      clearRegisterFailCount()
      captcha.setFailCount(0)
      trackFlowSucceeded(EVENTS.register_success, {
        method: 'password',
        had_captcha: hadCaptcha,
        fail_count_client: failCountAtSubmit,
      })
      // Keep the button busy until the next page takes over.
      setLeaving(true)
      router.push(
        next
          ? `/verify-email/sent?${new URLSearchParams({ next })}`
          : '/verify-email/sent',
      )
    } catch (error: unknown) {
      const fails = incrementRegisterFailCount()
      captcha.setFailCount(fails)
      const abuse = parseAuthAbuseError(error)
      if (abuse.captchaRequired) captcha.markApiRequiresCaptcha()
      else captcha.resetChallenge()
      if (abuse.retryAfterSeconds) startCooldown(abuse.retryAfterSeconds)
      trackFlowFailed(EVENTS.register_fail, error, {
        flow: 'register',
        action: 'register',
        operation: 'Register',
        route: '/register',
        extra: {
          method: 'password',
          had_captcha: hadCaptcha,
          fail_count_client: fails,
          rate_limited: abuse.rateLimited,
        },
      })
      setMessage(registerMessageFor(error))
    }
  }

  const messageText =
    message === 'emailTaken' ||
    message === 'weakPassword' ||
    message === 'failed'
      ? t.messages[message]
      : message
        ? shared.messages[message]
        : null
  return (
    <AuthCard
      title={t.title}
      description={t.description}
      footer={
        <>
          {t.loginPrompt}{' '}
          <Link
            href={authSwitchHref('/login', searchParams)}
            fontWeight={500}
            color="text.link"
          >
            {t.loginLink}
          </Link>
        </>
      }
    >
      <Box w="full">
        <Box asChild w="full">
          <form method="post" onSubmit={handleSubmit(onValid)} noValidate>
            <FormStack>
              {/* Underline fields name themselves with an icon and a
                  placeholder; the label is kept for assistive technology. */}
              <FormField
                label={t.fullNameLabel}
                labelHidden
                errorText={fieldError(errors.fullName?.message)}
              >
                <NameInput
                  placeholder={t.fullNameLabel}
                  {...registerField('fullName')}
                />
              </FormField>

              <FormField
                label={t.emailLabel}
                labelHidden
                errorText={fieldError(errors.email?.message)}
              >
                <EmailInput
                  placeholder={t.emailLabel}
                  autoComplete="email"
                  {...registerField('email')}
                />
              </FormField>

              <FormField
                label={t.passwordLabel}
                labelHidden
                helperText={shared.fields.passwordHint}
                helperTextProps={{ px: 0 }}
                errorText={fieldError(errors.password?.message)}
              >
                <PasswordInput
                  placeholder={t.passwordLabel}
                  autoComplete="new-password"
                  {...registerField('password')}
                />
              </FormField>

              <FormField
                label={t.confirmPasswordLabel}
                labelHidden
                errorText={fieldError(errors.confirmPassword?.message)}
              >
                <PasswordInput
                  placeholder={t.confirmPasswordLabel}
                  autoComplete="new-password"
                  {...registerField('confirmPassword')}
                />
              </FormField>

              {captcha.requiresCaptcha ? (
                <TurnstileField
                  onTokenChange={captcha.setToken}
                  resetSignal={captcha.resetSignal}
                />
              ) : null}

              {/* The consent line and the marketing box sit right above the
                  main button (FE-668). The line covers every way in on this
                  page: Create account here, and Google and Apple under the
                  divider, which send the same consent. */}
              <Stack gap="form.fieldGap" w="full" data-signup-consent="">
                <ConsentLine />
                <Controller
                  name="marketingOptIn"
                  control={control}
                  render={({ field }) => (
                    <AuthCheckbox
                      name={field.name}
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      inputRef={field.ref}
                      label={t.marketingOptIn}
                    />
                  )}
                />
              </Stack>

              {/* The message slides open above the button (motion group A,
                  Ryan 22 Nov). Its 20 is inside its fold, so the pair is
                  one slot of the form and nothing jumps. */}
              <Stack gap={0} w="full">
                <Reveal open={Boolean(messageText)} spaceBelow="form.fieldGap">
                  <AuthAlert>{messageText}</AuthAlert>
                </Reveal>
                <Button
                  type="submit"
                  // The whole send, not only the sign-up call: reading the
                  // account and the opt-in still run after it.
                  loading={isSubmitting || leaving}
                  disabled={waiting || checkPending}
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
        {isSocialAuthConfigured() ? (
          <AuthSocialRow>
            <GoogleAuthButton
              next={next}
              onSignedIn={applyMarketingOptIn}
              consent
              round
            />
            <AppleAuthButton
              next={next}
              onSignedIn={applyMarketingOptIn}
              consent
              round
            />
          </AuthSocialRow>
        ) : null}
      </Box>
    </AuthCard>
  )
}
