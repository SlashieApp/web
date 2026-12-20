import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, waitFor, within } from 'storybook/test'

import { AuthCard } from '@/app/(auth)/components/ui/AuthCard'
import {
  boxOf,
  expectPx,
  expectWindowWidth,
  viewportAt,
} from '@/ui/PageContainer/pageLines.testing'
import { Button } from '@ui'

import { AuthWaveHold } from './AuthWaveContext'
import { AuthWaveShell, replayAuthWaveSplash } from './AuthWaveShell'

const loginCard = (
  <AuthCard
    title="Log in to Slashie"
    description="Manage requests, quotes, and worker tools from one account."
    footer="New to Slashie? Create an account"
  >
    <Button w="full" size="form">
      Log in
    </Button>
  </AuthCard>
)

const signUpCard = (
  <AuthCard
    title="Create your account"
    description="One account for posting tasks, comparing quotes, and earning as a worker."
    footer="Already have an account? Log in"
  >
    <Button w="full" size="form">
      Create account
    </Button>
  </AuthCard>
)

/**
 * Log in and Sign up's shell (FE-664): the dark wave header over the curved
 * sheet. In the app it lives in the auth layout and morphs between the two.
 */
const meta = {
  title: 'Auth/Parts/AuthWaveShell',
  component: AuthWaveShell,
  parameters: { layout: 'fullscreen' },
  args: { entry: 'login', children: loginCard },
} satisfies Meta<typeof AuthWaveShell>

export default meta
type Story = StoryObj<typeof meta>

const frameOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-part=frame]') as HTMLElement

/** Log in on a phone: full-bleed header with the logo, the card on the sheet; Back is inert. */
export const LoginPhone: Story = {
  ...viewportAt(390),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expectWindowWidth(canvasElement, 390)
    await waitFor(() =>
      expect(frameOf(canvasElement).dataset.phase).toBe('open'),
    )
    const home = canvas.getByRole('link', { name: 'Slashie home' })
    expect(home).toBeVisible()
    expect(home.closest('[inert]')).toBeNull()
    expect(
      canvas.getByRole('button', { name: 'Back' }).closest('[inert]'),
    ).not.toBeNull()
    await canvas.findByRole('heading', { level: 1, name: 'Log in to Slashie' })
    expectPx(boxOf(frameOf(canvasElement)).width, 390, 'frame width')
  },
}

/** Sign up on a phone: a shorter header, Back in place of the logo (now inert). */
export const SignUpPhone: Story = {
  ...viewportAt(390),
  args: { entry: 'register', children: signUpCard },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(frameOf(canvasElement).dataset.phase).toBe('open'),
    )
    expect(await canvas.findByRole('button', { name: 'Back' })).toBeVisible()
    expect(
      canvas.getByRole('link', { name: 'Slashie home' }).closest('[inert]'),
    ).not.toBeNull()
    await canvas.findByRole('heading', {
      level: 1,
      name: 'Create your account',
    })
  },
}

/** Desktop: a framed card the status card's width (448), never stretched. */
export const LoginDesktop: Story = {
  ...viewportAt(1366),
  play: async ({ canvasElement }) => {
    expectWindowWidth(canvasElement, 1366)
    expectPx(boxOf(frameOf(canvasElement)).width, 448, 'frame width')
    await within(canvasElement).findByRole('link', { name: 'Terms' })
  },
}

/** Sign up on desktop: the same frame with the shorter header. */
export const SignUpDesktop: Story = {
  ...viewportAt(1366),
  args: { entry: 'register', children: signUpCard },
}

/**
 * The first visit with a saved session: the splash holds, logo centred and
 * "Just a moment…" under it, and the sheet stays down until the check ends.
 */
export const CheckingSession: Story = {
  ...viewportAt(390),
  args: { children: <AuthWaveHold /> },
  beforeEach: () => {
    replayAuthWaveSplash()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Just a moment…')).toBeVisible()
    await new Promise((resolve) => setTimeout(resolve, 800))
    expect(frameOf(canvasElement).dataset.phase).toBe('splash')
    expect(
      canvasElement.querySelector('[data-part=sheet]')?.hasAttribute('inert'),
    ).toBe(true)
  },
}
