import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import { formSpace } from '@/theme/styles'
import { gapBelow, gapBeside } from '@/ui/FormField/formGap.testing'

import { AppleSignInButton } from './AppleAuthButton'
import { AuthSocialRow } from './AuthSocialRow'

/** Stands in for Google's widget, which needs the network: its 48 slot. */
const googleSlot = (
  <div
    data-testid="google-slot"
    style={{
      width: 48,
      height: 48,
      borderRadius: 9999,
      border: '1px solid #dadce0',
      flexShrink: 0,
    }}
  />
)

/**
 * Log in and Sign up's other ways in (FE-668): the "Or continue with"
 * divider, then Google and Apple as round icon buttons, centred, 24 apart.
 */
const meta = {
  title: 'Auth/Parts/AuthSocialRow',
  component: AuthSocialRow,
  parameters: { layout: 'padded' },
  args: {
    children: (
      <>
        {googleSlot}
        <AppleSignInButton
          round
          label="Continue with Apple"
          onClick={() => {}}
        />
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 384, margin: '0 auto' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AuthSocialRow>

export default meta
type Story = StoryObj<typeof meta>

/** Sign up: the row alone (its consent line sits above the main button). */
export const SignUp: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const divider = canvas.getByText('Or continue with')
      .parentElement as HTMLElement
    const google = canvas.getByTestId('google-slot')
    const apple = canvas.getByRole('button', { name: 'Continue with Apple' })
    await expect(gapBelow(divider, google)).toBe(
      formSpace.dividerToAlternatives,
    )
    await expect(gapBeside(google, apple)).toBe(24)
    // Centred in the column.
    const row = (
      canvasElement.querySelector('[data-auth-social]') as Element
    ).getBoundingClientRect()
    const pairCentre =
      (google.getBoundingClientRect().left +
        apple.getBoundingClientRect().right) /
      2
    await expect(
      Math.abs(pairCentre - (row.left + row.width / 2)),
    ).toBeLessThan(1)
    await expect(canvasElement.querySelector('[data-consent-line]')).toBeNull()
  },
}

/**
 * Log in: Google and Apple make an account for someone new, so the consent
 * line sits a field gap under them, centred.
 */
export const LogIn: Story = {
  args: { consent: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const apple = canvas.getByRole('button', { name: 'Continue with Apple' })
    const line = canvasElement.querySelector(
      '[data-consent-line]',
    ) as HTMLElement
    await expect(gapBelow(apple, line)).toBe(formSpace.fieldGap)
    await expect(getComputedStyle(line).textAlign).toBe('center')
    await expect(
      within(line).getByRole('link', { name: 'Terms of Service' }),
    ).toHaveAttribute('href', '/terms')
  },
}
