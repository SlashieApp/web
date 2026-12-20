import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import { AppleSignInButton } from './AppleAuthButton'

/** Apple's button, styled to match Google's outline widget beside it. */
const meta = {
  title: 'Auth/AppleAuthButton',
  component: AppleSignInButton,
  parameters: { layout: 'padded' },
  args: { label: 'Continue with Apple', onClick: () => {} },
} satisfies Meta<typeof AppleSignInButton>

export default meta
type Story = StoryObj<typeof meta>

/** Ready: the live button renders this once Apple's script has loaded. */
export const Default: Story = {}

/**
 * Round (Log in and Sign up, FE-668): the icon alone in a 48 circle; the
 * label is its accessible name.
 */
export const Round: Story = {
  args: { round: true },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', {
      name: 'Continue with Apple',
    })
    const box = button.getBoundingClientRect()
    await expect(box.width).toBe(48)
    await expect(box.height).toBe(48)
    await expect(button).toHaveTextContent('')
  },
}

/** Disabled: before Apple's script loads, or while a sign-in is running. */
export const Disabled: Story = { args: { disabled: true } }
