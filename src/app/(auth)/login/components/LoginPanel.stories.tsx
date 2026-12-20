import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type ComponentProps, useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { expectRingHugsLabel } from '@/app/(auth)/helpers/authSpacing.testing'
import {
  withAuthWidgets,
  withSession,
} from '@/app/(auth)/helpers/authStoryDecorator'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { formSpace, minHitArea } from '@/theme/styles'
import { gapBelow, gapBeside, heightOf } from '@/ui/FormField/formGap.testing'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { revealsSettled } from '@/ui/Reveal/Reveal.testing'

import { LoginPanel } from './LoginPanel'

type Canvas = ReturnType<typeof within>

/** The consent line under Google and Apple (FE-570, FE-668). */
const CONSENT =
  "By continuing, you confirm you're 18 or over and agree to the Terms of Service and Privacy Policy."

/** The consent line's paragraph. */
async function consentLine(canvas: Canvas) {
  return canvas.findByText(
    (_: string, node: Element | null) =>
      node?.hasAttribute('data-consent-line') === true &&
      node.textContent === CONSENT,
  )
}

/** The round Google and Apple buttons are 24 apart (`AuthSocialRow`). */
const SOCIAL_GAP = 24

/** The pieces of the log-in form the spacing checks measure. */
async function loginParts(canvas: Canvas) {
  const title = await canvas.findByRole('heading', { level: 1 })
  const subtitle = title.nextElementSibling as HTMLElement
  // The label is kept for assistive technology and not drawn (FE-668).
  const labelOf = (name: string) =>
    canvas.getByText(name, { selector: 'label' }) as HTMLElement
  const field = (name: string) => labelOf(name).parentElement as HTMLElement
  const email = field('Email')
  const password = field('Password')
  const shellOf = (root: HTMLElement) =>
    (root.querySelector('input') as HTMLElement).parentElement as HTMLElement
  const forgot = canvas.getByRole('link', { name: 'Forgot password?' })
  const keep = canvas.getByRole('checkbox', { name: 'Keep me signed in' })
  const keepRoot = keep.closest('label') as HTMLElement
  const keepControl = keepRoot.querySelector(
    '[data-part="control"]',
  ) as HTMLElement
  const keepLabel = canvas.getByText('Keep me signed in')
  const main = canvas.getByRole('button', { name: 'Log in' })
  const divider = (await canvas.findByText('Or continue with'))
    .parentElement as HTMLElement
  const apple = await canvas.findByRole('button', {
    name: 'Continue with Apple',
  })
  // Google's widget sits in its own container, before Apple's button.
  const google = apple.previousElementSibling as HTMLElement
  return {
    title,
    subtitle,
    consent: await consentLine(canvas),
    email,
    password,
    emailLabel: labelOf('Email'),
    passwordLabel: labelOf('Password'),
    emailShell: shellOf(email),
    passwordShell: shellOf(password),
    forgot,
    /** The link's visible line (its 44 target is padding around it). */
    forgotLabel: forgot.querySelector('[data-hit-area-label]') as HTMLElement,
    keepRoot,
    keepControl,
    keepLabel,
    keepRow: keepLabel.parentElement as HTMLElement,
    main,
    divider,
    socialRow: apple.parentElement as HTMLElement,
    google,
    apple,
  }
}

/**
 * The layout (FE-668), measured between visible edges with the form spacing
 * tokens: header 8 and 24, the fields 20 apart with no drawn label, "Keep me
 * signed in" and "Forgot password?" on one row 20 under Password, the main
 * button 20 below, the "Or continue with" divider 24 either side, the round
 * Google and Apple buttons 24 apart and centred, the consent line 20 under
 * them; fields and buttons 48 tall; 44 to tap.
 */
async function expectLoginSpacing(canvas: Canvas, { wraps = false } = {}) {
  const p = await loginParts(canvas)

  await expect(gapBelow(p.title, p.subtitle)).toBe(formSpace.titleToSubtitle)
  await expect(gapBelow(p.subtitle, p.emailShell)).toBe(formSpace.headerToBody)
  await expect(gapBelow(p.emailShell, p.passwordShell)).toBe(formSpace.fieldGap)
  await expect(gapBelow(p.passwordShell, p.keepControl)).toBe(
    formSpace.fieldGap,
  )
  if (wraps) {
    // Too narrow for one row: the link moves under the box, a field gap down.
    await expect(gapBelow(p.keepControl, p.forgotLabel)).toBe(
      formSpace.fieldGap,
    )
    await expect(gapBelow(p.forgotLabel, p.main)).toBe(formSpace.bodyToAction)
  } else {
    // One row: the link's line is level with the box.
    await expect(p.forgotLabel.getBoundingClientRect().top).toBe(
      p.keepControl.getBoundingClientRect().top,
    )
    await expect(gapBelow(p.keepControl, p.main)).toBe(formSpace.bodyToAction)
  }
  await expect(gapBelow(p.main, p.divider)).toBe(formSpace.actionToDivider)
  await expect(gapBelow(p.divider, p.socialRow)).toBe(
    formSpace.dividerToAlternatives,
  )
  await expect(gapBelow(p.socialRow, p.consent)).toBe(formSpace.fieldGap)

  // The labels are not drawn: each field names itself with its placeholder.
  for (const [label, shell, name] of [
    [p.emailLabel, p.emailShell, 'Email'],
    [p.passwordLabel, p.passwordShell, 'Password'],
  ] as const) {
    await expect(getComputedStyle(label).position).toBe('absolute')
    await expect(label.getBoundingClientRect().width).toBeLessThanOrEqual(1)
    await expect(shell.querySelector('input')).toHaveAttribute(
      'placeholder',
      name,
    )
    // An underline field: a rule under it, no box.
    const style = getComputedStyle(shell)
    await expect(style.borderBottomWidth).toBe('1px')
    await expect(style.borderTopWidth).toBe('0px')
    await expect(style.borderLeftWidth).toBe('0px')
  }

  // "Forgot password?" ends flush with the field's right edge.
  const shellRight = p.passwordShell.getBoundingClientRect().right
  await expect(shellRight - p.forgot.getBoundingClientRect().right).toBe(0)

  // 48 tall: the fields and the main button; Google and Apple are 48 circles.
  for (const control of [p.emailShell, p.passwordShell, p.main]) {
    await expect(heightOf(control)).toBe(formSpace.controlHeight)
  }
  for (const round of [p.google, p.apple]) {
    const box = round.getBoundingClientRect()
    await expect(box.height).toBe(formSpace.controlHeight)
    await expect(box.width).toBe(formSpace.controlHeight)
  }
  await expect(getComputedStyle(p.apple).borderRadius).toBe('9999px')
  await expect(gapBeside(p.google, p.apple)).toBe(SOCIAL_GAP)
  // The pair is centred under the main button.
  const main = p.main.getBoundingClientRect()
  const pairCentre =
    (p.google.getBoundingClientRect().left +
      p.apple.getBoundingClientRect().right) /
    2
  await expect(
    Math.abs(pairCentre - (main.left + main.width / 2)),
  ).toBeLessThan(1)

  // Order, top to bottom: header, fields, button, divider, Google, Apple,
  // consent.
  const inOrder = [
    p.title,
    p.email,
    p.password,
    p.main,
    p.divider,
    p.google,
    p.apple,
    p.consent,
  ]
  inOrder.forEach((node, i) => {
    const next = inOrder[i + 1]
    if (next) {
      expect(node.compareDocumentPosition(next)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    }
  })
  // The fields are there from the start: no "Continue with email" gate.
  await expect(
    canvas.queryByRole('button', { name: 'Continue with email' }),
  ).toBeNull()
  await expect(canvas.queryByText('Or with email')).toBeNull()

  // The visible row is one 20px line; the tap targets are 44 and add no space.
  await expect(heightOf(p.keepControl)).toBe(20)
  await expect(heightOf(p.forgotLabel)).toBe(20)
  await expect(heightOf(p.keepRow)).toBeGreaterThanOrEqual(minHitArea)
  await expect(heightOf(p.forgot)).toBeGreaterThanOrEqual(minHitArea)
}

/** The sign-in column for each login view, message and notice (`views/README.md`). */
const meta = {
  title: 'Auth/Login/LoginPanel',
  component: LoginPanel,
  parameters: { layout: 'padded' },
  args: {
    view: 'signIn',
    message: null,
    notice: null,
    retryInSeconds: 0,
    submitting: false,
    securitySolved: false,
    securityResetSignal: 0,
    onSecurityToken: fn(),
    next: null,
    registerHref: '/register',
    defaultValues: { email: '', password: '' },
    onSubmit: fn(),
  },
  decorators: [withAuthWidgets(), withSession()],
} satisfies Meta<typeof LoginPanel>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Log in (FE-668): Email and Password on show from the start, then the main
 * button, "Or continue with" and the round Google and Apple buttons. No
 * eyebrow above the title. Here the panel is on its own, so the card carries
 * the title; in the app the wave shell's header does (`AuthWaveShell`). The
 * gaps are the form spacing system's (`formSpace`), measured.
 */
export const SignIn: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { level: 1, name: 'Log in to Slashie' })
    expect(canvas.queryByText('Account')).toBeNull()
    await expectLoginSpacing(canvas)
  },
}

/** Phone width: the same gaps, "Forgot password?" still beside the box. */
export const Phone: Story = {
  ...viewportAt(390),
  play: async ({ canvasElement }) => {
    await expectLoginSpacing(within(canvasElement))
  },
}

/**
 * The narrowest phone (320, so the sheet's column is 272): the row has no
 * room for both, so "Forgot password?" wraps under "Keep me signed in", still
 * at the right edge and a field gap from the box and from the button.
 */
export const NarrowPhone: Story = {
  ...viewportAt(320),
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 272 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expectLoginSpacing(within(canvasElement), { wraps: true })
  },
}

/**
 * "Forgot password?" and the "Keep me signed in" row are 44 tall to tap, yet
 * add no visible space: each reaches 12 into the gap above the row and 12
 * into the gap below it. A press on either edge lands on the control, and
 * the field above keeps the 8 between it and the targets.
 */
export const TapTargets: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const p = await loginParts(canvas)
    p.forgot.scrollIntoView({ block: 'center' })

    const at = (x: number, y: number) => document.elementFromPoint(x, y)
    const link = p.forgot.getBoundingClientRect()
    const x = link.left + link.width / 2
    await expect(link.height).toBe(minHitArea)
    await expect(p.forgot.contains(at(x, link.top + 1))).toBe(true)
    await expect(p.forgot.contains(at(x, link.bottom - 1))).toBe(true)
    // The targets stop short of the field: its bottom edge is still its own.
    const shell = p.passwordShell.getBoundingClientRect()
    const reach = (minHitArea - 20) / 2
    await expect(link.top - shell.bottom).toBe(formSpace.fieldGap - reach)
    await expect(p.forgot.contains(at(x, shell.bottom - 1))).toBe(false)
    // Side by side, so the two targets never meet.
    await expect(gapBeside(p.keepRow, p.forgot)).toBeGreaterThan(0)

    const row = p.keepRow.getBoundingClientRect()
    const rx = row.left + 4
    await expect(row.height).toBe(minHitArea)
    await expect(row.top).toBe(link.top)
    await expect(p.keepRoot.contains(at(rx, row.top + 1))).toBe(true)
    await expect(p.keepRoot.contains(at(rx, row.bottom - 1))).toBe(true)
  },
}

/**
 * The keyboard ring on "Forgot password?" is drawn on the text line (20 tall),
 * not around the 44px target it is grown to: the target is padding, and the
 * ring would otherwise run into the gaps above and below the row.
 */
export const ForgotLinkRingHugsText: Story = {
  play: async ({ canvasElement }) => {
    const p = await loginParts(within(canvasElement))
    await expectRingHugsLabel(p.forgot)
  },
}

/** Submitted empty: the fields say what's missing. */
export const EmptySubmit: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Log in' }))
    await canvas.findByText('Enter your email.')
    const passwordError = await canvas.findByText('Password is required.')
    expect(args.onSubmit).not.toHaveBeenCalled()

    // Each error sits 4 under its field; then the field gap to what follows.
    const p = await loginParts(canvas)
    const error = passwordError.closest('[id$="-error"]') as HTMLElement
    await expect(gapBelow(p.passwordShell, error)).toBe(
      formSpace.controlToHelper,
    )
    await expect(gapBelow(error, p.keepControl)).toBe(formSpace.fieldGap)
    const emailError = (await canvas.findByText('Enter your email.')).closest(
      '[id$="-error"]',
    ) as HTMLElement
    await expect(gapBelow(p.emailShell, emailError)).toBe(
      formSpace.controlToHelper,
    )
    await expect(gapBelow(emailError, p.passwordShell)).toBe(formSpace.fieldGap)
    // The rule under an invalid field turns to the error border colour (it
    // eases, so wait for it).
    const probe = document.createElement('span')
    probe.style.color = 'var(--chakra-colors-status-danger-solid)'
    canvasElement.append(probe)
    const dangerBorder = getComputedStyle(probe).color
    probe.remove()
    await waitFor(() =>
      expect(getComputedStyle(p.emailShell).borderBottomColor).toBe(
        dangerBorder,
      ),
    )
  },
}

/** Logging in: the button is busy. */
export const Submitting: Story = {
  args: {
    submitting: true,
    defaultValues: { email: 'sam@example.com', password: 'correct-horse' },
  },
}

/** Wrong email or password. */
export const InvalidCredentials: Story = {
  args: { message: 'invalidCredentials' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const alert = await canvas.findByRole('alert')
    expect(alert).toHaveTextContent('Email or password is incorrect.')
    // A form-level error is one more field: 20 above it and 20 to the button.
    const p = await loginParts(canvas)
    await expect(gapBelow(p.keepControl, alert)).toBe(formSpace.fieldGap)
    await expect(gapBelow(alert, p.main)).toBe(formSpace.bodyToAction)
  },
}

/** Third failed attempt: Log in waits for the security check. */
export const SecurityCheck: Story = {
  args: { view: 'securityCheck', message: 'invalidCredentials' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Security check placeholder')
    expect(canvas.getByRole('button', { name: 'Log in' })).toBeDisabled()
    // The check is a field: 20 below Keep me signed in, 8 label to widget, then
    // 20 to the error that came with the failed attempt, and 20 to the button.
    const p = await loginParts(canvas)
    const check = canvas.getByText('Security check')
      .parentElement as HTMLElement
    const widget = check.lastElementChild as HTMLElement
    const alert = canvas.getByRole('alert')
    await expect(gapBelow(p.keepControl, check)).toBe(formSpace.fieldGap)
    await expect(gapBelow(canvas.getByText('Security check'), widget)).toBe(
      formSpace.labelToControl,
    )
    await expect(gapBelow(check, alert)).toBe(formSpace.fieldGap)
    await expect(gapBelow(alert, p.main)).toBe(formSpace.bodyToAction)
  },
}

/** The security check is solved: Log in is available again. */
export const SecurityCheckSolved: Story = {
  args: { view: 'securityCheck', securitySolved: true },
  play: async ({ canvasElement }) => {
    expect(
      within(canvasElement).getByRole('button', { name: 'Log in' }),
    ).toBeEnabled()
  },
}

/** The API asked for the security check before the third failure. */
export const SecurityCheckRequired: Story = {
  args: { view: 'securityCheck', message: 'securityCheckRequired' },
}

/** The security check failed or expired. */
export const SecurityCheckFailed: Story = {
  args: { view: 'securityCheck', message: 'securityCheckFailed' },
}

/** Too many attempts: the button counts down to the retry. */
export const RateLimited: Story = {
  args: { view: 'rateLimited', message: 'rateLimited', retryInSeconds: 42 },
  play: async ({ canvasElement }) => {
    expect(
      within(canvasElement).getByRole('button', { name: 'Try again in 42s' }),
    ).toBeDisabled()
  },
}

/** The API can't be reached. */
export const NetworkError: Story = {
  args: { message: 'networkError' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('alert')).toHaveTextContent(
      "Can't reach Slashie. Check your connection and try again.",
    )
  },
}

/** Any other failure. */
export const Failed: Story = {
  args: { message: 'failed' },
}

/** After requesting deletion: the date it happens. */
export const DeletionScheduled: Story = {
  args: { notice: { kind: 'scheduled', date: '2030-11-12' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const notice = await canvas.findByText(
      'Your account will be deleted on 12 November 2030. Sign in before then to restore it.',
    )
    // Header 24, the notice, then 20 to the first field.
    const p = await loginParts(canvas)
    const box = notice.closest('[role="status"]') as HTMLElement
    await expect(gapBelow(p.subtitle, box)).toBe(formSpace.headerToBody)
    await expect(gapBelow(box, p.emailShell)).toBe(formSpace.fieldGap)
  },
}

/** Deletion link without a usable date. */
export const DeletionScheduledNoDate: Story = {
  args: { notice: { kind: 'scheduled', date: null } },
}

/** From the deletion emails: sign in to restore. */
export const RestoreAccount: Story = {
  args: { notice: { kind: 'restore' } },
}

/** Traditional Chinese copy, picked from the `/zh-hk` URL prefix. */
export const TraditionalChinese: Story = {
  args: { message: 'networkError' },
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/login' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', {
      level: 1,
      name: '登入 Slashie',
    })
    // The fields name themselves in Chinese, and the divider is the shared one.
    await expect(canvas.getByLabelText('電郵')).toHaveAttribute(
      'placeholder',
      '電郵',
    )
    await expect(canvas.getByLabelText('密碼')).toHaveAttribute(
      'placeholder',
      '密碼',
    )
    await canvas.findByText('或使用以下方式繼續')
    expect(canvas.queryByText('或使用電郵')).toBeNull()
    await expect(
      canvas.getByRole('button', { name: '使用 Apple 繼續' }),
    ).toBeVisible()
    await expect(
      canvas.getByText(
        (_: string, node: Element | null) =>
          node?.textContent ===
          '繼續即表示你確認已年滿 18 歲，並同意服務條款及私隱政策。',
        { selector: 'p' },
      ),
    ).toBeVisible()
  },
}

/**
 * The other ways in (FE-668): Google and Apple as round icon buttons, each
 * named for assistive technology, with the consent line and its links under
 * them (FE-570: they make an account for someone new here too).
 */
export const OtherWaysIn: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const p = await loginParts(canvas)
    await expect(p.apple).toHaveAccessibleName('Continue with Apple')
    // Icon only: the name is not drawn in the button.
    await expect(p.apple).toHaveTextContent('')
    await expect(
      within(p.consent).getByRole('link', { name: 'Terms of Service' }),
    ).toHaveAttribute('href', '/terms')
    await expect(
      within(p.consent).getByRole('link', { name: 'Privacy Policy' }),
    ).toHaveAttribute('href', '/privacy')
    await expect(getComputedStyle(p.consent).textAlign).toBe('center')
  },
}

/** A link that brings an email shows it filled in. */
export const OpensWithEmail: Story = {
  args: { defaultValues: { email: 'alex@example.com', password: '' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByLabelText('Email')).toHaveValue(
      'alex@example.com',
    )
  },
}

/** Story-only: the first try fails, as a wrong password does. */
function FailsOnce(props: ComponentProps<typeof LoginPanel>) {
  const [message, setMessage] =
    useState<ComponentProps<typeof LoginPanel>['message']>(null)
  return (
    <LoginPanel
      {...props}
      message={message}
      onSubmit={() => setMessage('invalidCredentials')}
    />
  )
}

/**
 * A failed try (motion group A, Ryan 22 Nov): the message slides open above
 * Log in and pushes it down, in place of popping in. At rest it is one more
 * field of the form: 20 above it and 20 to the button, as before.
 */
export const MessageSlidesOpen: Story = {
  render: (args) => <FailsOnce {...args} />,
  args: { defaultValues: { email: 'alex@example.com', password: '' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const p = await loginParts(canvas)
    await expect(canvas.queryByRole('alert')).toBeNull()
    await userEvent.type(p.password.querySelector('input') as HTMLElement, 'x')
    await userEvent.click(p.main)
    const alert = await canvas.findByRole('alert')
    // It starts folded and opens: in the page before it is at rest.
    await expect(alert.closest('[data-reveal]')).toHaveAttribute(
      'data-reveal-at-rest',
      'false',
    )
    await revealsSettled(canvasElement)
    await expect(alert).toHaveTextContent('Email or password is incorrect.')
    await expect(gapBelow(p.keepControl, alert)).toBe(formSpace.fieldGap)
    await expect(gapBelow(alert, p.main)).toBe(formSpace.bodyToAction)
  },
}
