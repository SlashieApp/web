import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { clearRegisterFailCount } from '@/app/(auth)/helpers/authFailCount'
import {
  StorySeed,
  type StorySessionOptions,
  withAuthWidgets,
  withSession,
} from '@/app/(auth)/helpers/authStoryDecorator'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { formSpace, minHitArea } from '@/theme/styles'
import { gapBelow, gapBeside, heightOf } from '@/ui/FormField/formGap.testing'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { revealsSettled } from '@/ui/Reveal/Reveal.testing'
import { getAuthToken } from '@/utils/auth'

import { RegisterScreen } from './RegisterScreen'

/**
 * /register (FE-668): Full name, Email, Password and Confirm password as
 * underline fields on show from the start, the consent line (18 or over,
 * Terms and Privacy) and the unticked marketing box right above Create
 * account, then "Or continue with" and Google and Apple as round icon
 * buttons. No consent boxes: the line covers every way in. Here the screen is
 * on its own, so the card carries the title; in the app the wave shell's
 * header does.
 */
const meta = {
  title: 'Auth/Register/RegisterScreen',
  component: RegisterScreen,
  parameters: {
    layout: 'padded',
    nextjs: { navigation: { pathname: '/register' } },
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 448, margin: '0 auto' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RegisterScreen>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Failed sign-ups count in sessionStorage and the third one asks for the
 * security check, so every story starts from none.
 */
const freshFailCount: Decorator = (Story) => (
  <StorySeed apply={clearRegisterFailCount} reset={clearRegisterFailCount}>
    <Story />
  </StorySeed>
)

const decorate = (session: StorySessionOptions = {}) => [
  freshFailCount,
  withAuthWidgets(),
  withSession(session),
]

type Canvas = ReturnType<typeof within>

const CONSENT =
  'By continuing, you confirm you’re 18 or over and agree to the Terms of Service and Privacy Policy.'

/** The round Google and Apple buttons are 24 apart (`AuthSocialRow`). */
const SOCIAL_GAP = 24

async function fillForm(canvas: Canvas) {
  await userEvent.type(canvas.getByLabelText('Full name'), 'Alex Chen')
  await userEvent.type(canvas.getByLabelText('Email'), 'alex@example.com')
  await userEvent.type(canvas.getByLabelText('Password'), 'password1')
  await userEvent.type(canvas.getByLabelText('Confirm password'), 'password1')
  await userEvent.click(canvas.getByRole('button', { name: 'Create account' }))
}

/** The marketing row: its box, its label's lines and its tap target. */
function marketingRow(canvas: Canvas) {
  const root = canvas
    .getByRole('checkbox', { name: /Send me Slashie news and tips/ })
    .closest('label') as HTMLElement
  const label = root.querySelector('[data-part="label"]') as HTMLElement
  return {
    root,
    control: root.querySelector('[data-part="control"]') as HTMLElement,
    label,
    hit: label.parentElement as HTMLElement,
  }
}

function canvasConsent(canvas: Canvas) {
  return canvas.getByText(
    (_: string, node: Element | null) => node?.textContent === CONSENT,
    {
      selector: 'p',
    },
  )
}

/** The pieces of the sign-up form the spacing checks measure. */
async function registerParts(canvas: Canvas) {
  const title = await canvas.findByRole('heading', { level: 1 })
  // The label is kept for assistive technology and not drawn (FE-668).
  const labelOf = (name: string) =>
    canvas.getByText(name, { selector: 'label' }) as HTMLElement
  const field = (name: string) => labelOf(name).parentElement as HTMLElement
  const shellOf = (root: HTMLElement) =>
    (root.querySelector('input') as HTMLElement).parentElement as HTMLElement
  const names = ['Full name', 'Email', 'Password', 'Confirm password'] as const
  const [fullName, email, password, confirm] = names.map(field)
  const apple = await canvas.findByRole('button', {
    name: 'Continue with Apple',
  })
  return {
    title,
    subtitle: title.nextElementSibling as HTMLElement,
    names,
    labelOf,
    fullName,
    email,
    password,
    confirm,
    fields: [fullName, email, password, confirm],
    shellOf,
    consent: canvasConsent(canvas),
    marketing: marketingRow(canvas),
    main: canvas.getByRole('button', { name: 'Create account' }),
    divider: (await canvas.findByText('Or continue with'))
      .parentElement as HTMLElement,
    socialRow: apple.parentElement as HTMLElement,
    // Google's widget sits in its own container, before Apple's button.
    google: apple.previousElementSibling as HTMLElement,
    apple,
  }
}

/**
 * The layout (FE-668), measured between visible edges with the form spacing
 * tokens: header 8 and 24, the fields 20 apart with no drawn label, the
 * password helper 4 under its field, the consent line 20 under the last
 * field, the marketing row 20 under it and 20 above the main button, the "Or
 * continue with" divider 24 either side, the round Google and Apple buttons
 * 24 apart and centred; fields and buttons 48 tall; the marketing row 44 to
 * tap.
 */
async function expectRegisterSpacing(canvas: Canvas) {
  const p = await registerParts(canvas)
  const shells = p.fields.map(p.shellOf)
  const [nameShell, emailShell, passwordShell, confirmShell] = shells

  await expect(gapBelow(p.title, p.subtitle)).toBe(formSpace.titleToSubtitle)
  await expect(gapBelow(p.subtitle, nameShell)).toBe(formSpace.headerToBody)
  await expect(gapBelow(nameShell, emailShell)).toBe(formSpace.fieldGap)
  await expect(gapBelow(emailShell, passwordShell)).toBe(formSpace.fieldGap)
  const helper = canvas.getByText('At least 8 characters.')
  await expect(gapBelow(passwordShell, helper)).toBe(formSpace.controlToHelper)
  await expect(gapBelow(helper, confirmShell)).toBe(formSpace.fieldGap)
  await expect(gapBelow(confirmShell, p.consent)).toBe(formSpace.fieldGap)
  await expect(gapBelow(p.consent, p.marketing.control)).toBe(
    formSpace.fieldGap,
  )
  await expect(gapBelow(p.marketing.label, p.main)).toBe(formSpace.bodyToAction)
  await expect(gapBelow(p.main, p.divider)).toBe(formSpace.actionToDivider)
  await expect(gapBelow(p.divider, p.socialRow)).toBe(
    formSpace.dividerToAlternatives,
  )

  // The labels are not drawn: each field names itself with its placeholder
  // and has a leading icon. The helper starts at the field's left edge.
  for (const [i, name] of p.names.entries()) {
    const label = p.labelOf(name)
    await expect(getComputedStyle(label).position).toBe('absolute')
    await expect(label.getBoundingClientRect().width).toBeLessThanOrEqual(1)
    await expect(shells[i].querySelector('input')).toHaveAttribute(
      'placeholder',
      name,
    )
    await expect(shells[i].querySelector('svg')).not.toBeNull()
    // An underline field: a rule under it, no box.
    const style = getComputedStyle(shells[i])
    await expect(style.borderBottomWidth).toBe('1px')
    await expect(style.borderTopWidth).toBe('0px')
    await expect(style.borderLeftWidth).toBe('0px')
  }
  await expect(helper.getBoundingClientRect().left).toBe(
    passwordShell.getBoundingClientRect().left,
  )

  // 48 tall: the fields and the main button; Google and Apple are 48 circles.
  for (const control of [...shells, p.main]) {
    await expect(heightOf(control)).toBe(formSpace.controlHeight)
  }
  for (const round of [p.google, p.apple]) {
    const box = round.getBoundingClientRect()
    await expect(box.height).toBe(formSpace.controlHeight)
    await expect(box.width).toBe(formSpace.controlHeight)
  }
  await expect(gapBeside(p.google, p.apple)).toBe(SOCIAL_GAP)
  const main = p.main.getBoundingClientRect()
  const pairCentre =
    (p.google.getBoundingClientRect().left +
      p.apple.getBoundingClientRect().right) /
    2
  await expect(
    Math.abs(pairCentre - (main.left + main.width / 2)),
  ).toBeLessThan(1)
  await expect(heightOf(p.marketing.control)).toBe(20)
  await expect(heightOf(p.marketing.hit)).toBeGreaterThanOrEqual(minHitArea)

  // Order: header, the four fields, consent, marketing, button, divider,
  // Google, Apple.
  const inOrder = [
    p.title,
    ...p.fields,
    p.consent,
    p.marketing.root,
    p.main,
    p.divider,
    p.google,
    p.apple,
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
  // No consent boxes: the line is the consent, and it shows once.
  await expect(
    canvas.queryByRole('checkbox', { name: /18 or over/ }),
  ).toBeNull()
  await expect(canvas.queryByRole('checkbox', { name: /I agree/ })).toBeNull()
  await expect(
    canvas.getAllByText(
      (_: string, node: Element | null) => node?.textContent === CONSENT,
      { selector: 'p' },
    ),
  ).toHaveLength(1)
}

/**
 * Sign up (FE-668): the four fields, the consent line with its links and the
 * unticked marketing box above Create account, then the round Google and
 * Apple buttons.
 */
export const Default: Story = {
  decorators: decorate(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', {
      level: 1,
      name: 'Create your account',
    })
    await expectRegisterSpacing(canvas)
    const p = await registerParts(canvas)
    await expect(
      within(p.consent).getByRole('link', { name: 'Terms of Service' }),
    ).toHaveAttribute('href', '/terms')
    await expect(
      within(p.consent).getByRole('link', { name: 'Privacy Policy' }),
    ).toHaveAttribute('href', '/privacy')
    await expect(
      canvas.getByRole('checkbox', { name: /Send me Slashie news and tips/ }),
    ).not.toBeChecked()
  },
}

/**
 * Google and Apple work in one tap: nothing blocks or describes them, as the
 * consent line above the main button covers every way in. Each round button
 * is named for assistive technology.
 */
export const OneTapGoogleAndApple: Story = {
  decorators: decorate(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const p = await registerParts(canvas)
    await expect(p.apple).toBeEnabled()
    await expect(p.apple).toHaveAccessibleName('Continue with Apple')
    await expect(p.apple).toHaveTextContent('')
    await expect(p.apple).not.toHaveAttribute('aria-describedby')
    await expect(canvas.queryByText(/before continuing with Google/)).toBeNull()
  },
}

/** Phone width: the same gaps; the consent line wraps. */
export const Phone: Story = {
  ...viewportAt(390),
  decorators: decorate(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectRegisterSpacing(canvas)
    await expect(heightOf(canvasConsent(canvas))).toBeGreaterThan(20)
  },
}

/**
 * The marketing row is 44 tall to tap, yet adds no visible space: it reaches
 * into the 20 gaps above and below it, and a press on its edges lands on it,
 * never on the consent line or the main button.
 */
export const TapTargets: Story = {
  decorators: decorate(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const p = await registerParts(canvas)
    p.marketing.root.scrollIntoView({ block: 'center' })
    const at = (x: number, y: number) => document.elementFromPoint(x, y)
    const hit = p.marketing.hit.getBoundingClientRect()
    await expect(hit.height).toBeGreaterThanOrEqual(minHitArea)
    await expect(p.marketing.root.contains(at(hit.left + 4, hit.top + 1))).toBe(
      true,
    )
    await expect(
      p.marketing.root.contains(at(hit.left + 4, hit.bottom - 1)),
    ).toBe(true)
    await expect(hit.top).toBeGreaterThanOrEqual(
      p.consent.getBoundingClientRect().bottom,
    )
    await expect(hit.bottom).toBeLessThanOrEqual(
      p.main.getBoundingClientRect().top,
    )
  },
}

/**
 * Submitted empty: every field says what's missing, each 4 under what it is
 * about and 20 above the next field.
 */
export const EmptySubmit: Story = {
  decorators: decorate(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Create account' }),
    )
    await canvas.findByText('Enter your full name.')
    await canvas.findByText('Enter your email.')
    await canvas.findByText('Use at least 8 characters.')
    const p = await registerParts(canvas)
    const errorOf = (field: HTMLElement) =>
      field.querySelector('[id$="-error"]') as HTMLElement
    await expect(gapBelow(p.shellOf(p.fullName), errorOf(p.fullName))).toBe(
      formSpace.controlToHelper,
    )
    await expect(gapBelow(errorOf(p.fullName), p.shellOf(p.email))).toBe(
      formSpace.fieldGap,
    )
    const helper = canvas.getByText('At least 8 characters.')
    await expect(gapBelow(helper, errorOf(p.password))).toBe(
      formSpace.helperGap,
    )
    await expect(gapBelow(errorOf(p.password), p.shellOf(p.confirm))).toBe(
      formSpace.fieldGap,
    )
  },
}

/** The email already has an account. */
export const EmailTaken: Story = {
  decorators: decorate({
    responses: {
      Register: { kind: 'graphqlError', code: 'EMAIL_ALREADY_REGISTERED' },
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await fillForm(canvas)
    const alert = await canvas.findByRole('alert')
    // The message slides open above the button (motion group A): measure at rest.
    await revealsSettled(canvasElement)
    expect(alert).toHaveTextContent(
      'An account with this email already exists. Log in instead.',
    )
    // A form-level error is one more field: 20 above it and 20 to the button.
    const p = await registerParts(canvas)
    await expect(gapBelow(p.marketing.label, alert)).toBe(formSpace.fieldGap)
    await expect(gapBelow(alert, p.main)).toBe(formSpace.bodyToAction)
  },
}

/**
 * The API asks for the security check: it is one more field, 20 below the
 * last field and 20 above the consent line, 8 from its label to the widget;
 * the error sits 20 under the marketing row and 20 above the button.
 */
export const SecurityCheck: Story = {
  decorators: decorate({
    responses: {
      Register: { kind: 'graphqlError', code: 'CAPTCHA_REQUIRED' },
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await fillForm(canvas)
    const alert = await canvas.findByRole('alert')
    // The message slides open above the button (motion group A): measure at rest.
    await revealsSettled(canvasElement)
    await canvas.findByText('Security check placeholder')
    expect(
      canvas.getByRole('button', { name: 'Create account' }),
    ).toBeDisabled()

    const p = await registerParts(canvas)
    const label = canvas.getByText('Security check')
    const check = label.parentElement as HTMLElement
    const widget = check.lastElementChild as HTMLElement
    await expect(gapBelow(p.shellOf(p.confirm), check)).toBe(formSpace.fieldGap)
    await expect(gapBelow(label, widget)).toBe(formSpace.labelToControl)
    await expect(gapBelow(check, p.consent)).toBe(formSpace.fieldGap)
    await expect(gapBelow(p.marketing.label, alert)).toBe(formSpace.fieldGap)
    await expect(gapBelow(alert, p.main)).toBe(formSpace.bodyToAction)
  },
}

/**
 * The account is made but still being read: Create account stays busy, so a
 * second press can't send again and be told the email is taken.
 */
export const BusyAfterTheAccountIsMade: Story = {
  decorators: decorate({
    authLoading: true,
    responses: {
      Register: {
        kind: 'data',
        data: {
          register: {
            __typename: 'AuthPayload',
            token: 'story-new-account',
            user: {
              __typename: 'User',
              id: 'user-1',
              email: 'alex@example.com',
              emailVerified: false,
            },
          },
        },
      },
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await fillForm(canvas)
    await waitFor(() => expect(getAuthToken()).toBe('story-new-account'))
    // The sign-up call has answered; the account read has not.
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(
      canvas.getByRole('button', { name: 'Create account' }),
    ).toHaveAttribute('aria-busy', 'true')
  },
}

/** Too many sign-ups from this address. */
export const RateLimited: Story = {
  decorators: decorate({
    responses: {
      Register: { kind: 'graphqlError', code: 'REGISTER_RATE_LIMITED' },
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await fillForm(canvas)
    expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Too many attempts right now. Wait a bit and try again.',
    )
  },
}

/** The API can't be reached. */
export const NetworkError: Story = {
  decorators: decorate({
    responses: { Register: { kind: 'networkError' } },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await fillForm(canvas)
    expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Can’t reach Slashie. Check your connection and try again.',
    )
  },
}

/** Traditional Chinese: the fields, the consent line and the shared divider. */
export const TraditionalChinese: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/register' } } },
  decorators: [
    ...decorate(),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { level: 1, name: '建立你的帳戶' })
    await expect(
      canvas.getByText(
        (_, node) =>
          node?.textContent ===
          '繼續即表示你確認已年滿 18 歲，並同意服務條款及私隱政策。',
        { selector: 'p' },
      ),
    ).toBeVisible()
    for (const name of ['全名', '電郵', '密碼', '確認密碼']) {
      await expect(canvas.getByLabelText(name)).toHaveAttribute(
        'placeholder',
        name,
      )
    }
    await canvas.findByText('或使用以下方式繼續')
    expect(canvas.queryByText('或使用電郵')).toBeNull()
    await expect(
      canvas.getByRole('button', { name: '使用 Apple 繼續' }),
    ).toBeVisible()
  },
}
