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

/**
 * The title block (FE-668): the page's title and subtitle sit in the dark
 * header, white on the ink and greens, and stop clear of the sheet's curve;
 * the card on the sheet has no header of its own.
 */
async function expectHeadingInHeader(
  canvasElement: HTMLElement,
  title: string,
  subtitle: string,
) {
  const canvas = within(canvasElement)
  const frame = frameOf(canvasElement)
  const headings = await canvas.findAllByRole('heading', { level: 1 })
  expect(headings).toHaveLength(1)
  const heading = headings[0]
  expect(heading).toHaveTextContent(title)
  const header = heading.closest('header') as HTMLElement
  expect(header.dataset.part).toBe('spacer')
  expect(getComputedStyle(heading).color).toBe('rgb(255, 255, 255)')
  expect(getComputedStyle(heading).fontWeight).toBe('500')
  const sub = within(header).getByText(subtitle)
  const sheet = frame.querySelector('[data-part=sheet]') as HTMLElement
  expect(sheet.contains(heading)).toBe(false)
  expect(within(sheet).queryByText(subtitle)).toBeNull()
  // 48 above the sheet's top: the curved edge is drawn in that strip.
  const rect = (node: Element) => node.getBoundingClientRect()
  await waitFor(() =>
    expectPx(
      rect(sheet).top - rect(sub).bottom,
      48,
      'subtitle to the sheet top',
    ),
  )
  // Under the logo or Back row, never behind it.
  const control = frame.querySelector(
    frame.dataset.entry === 'register'
      ? '[data-part=back]'
      : '[data-part=logo]',
  ) as HTMLElement
  expect(rect(heading).top).toBeGreaterThanOrEqual(rect(control).bottom)
}

const LOGIN_SUBTITLE =
  'Manage requests, quotes, and worker tools from one account.'
const SIGN_UP_SUBTITLE =
  'One account for posting tasks, comparing quotes, and earning as a worker.'

/** Log in on a phone: full-bleed header with the logo and the title, the form on the sheet; Back is inert. */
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
    await expectHeadingInHeader(
      canvasElement,
      'Log in to Slashie',
      LOGIN_SUBTITLE,
    )
    expectPx(boxOf(frameOf(canvasElement)).width, 390, 'frame width')
  },
}

/** The narrowest phone: the title block still fits under the logo row. */
export const LoginNarrowPhone: Story = {
  ...viewportAt(320, 568),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(frameOf(canvasElement).dataset.phase).toBe('open'),
    )
    await expectHeadingInHeader(
      canvasElement,
      'Log in to Slashie',
      LOGIN_SUBTITLE,
    )
  },
}

/** Sign up on a phone: a shorter header, Back in place of the logo (now inert), the title under Back. */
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
    await expectHeadingInHeader(
      canvasElement,
      'Create your account',
      SIGN_UP_SUBTITLE,
    )
  },
}

/** The narrowest phone: the title block still fits under the Back row. */
export const SignUpNarrowPhone: Story = {
  ...viewportAt(320, 568),
  args: { entry: 'register', children: signUpCard },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(frameOf(canvasElement).dataset.phase).toBe('open'),
    )
    await expectHeadingInHeader(
      canvasElement,
      'Create your account',
      SIGN_UP_SUBTITLE,
    )
  },
}

/**
 * A tablet, just under `lg`: the title, the form and the links share the other
 * auth pages' 448 column, centred, with the logo over its left edge.
 */
export const LoginTablet: Story = {
  ...viewportAt(1023, 768),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(frameOf(canvasElement).dataset.phase).toBe('open'),
    )
    const frame = frameOf(canvasElement)
    const left = (boxOf(frame).width - 448) / 2
    for (const part of ['heading', 'content', 'links']) {
      const box = boxOf(
        frame.querySelector(`[data-part=${part}]`) as HTMLElement,
      )
      expectPx(box.width, 448, `${part} width`)
      expectPx(box.left, left, `${part} left`)
    }
    // The logo settles once the sheet is up.
    await waitFor(() =>
      expectPx(
        boxOf(frame.querySelector('[data-part=logo]') as HTMLElement).left,
        left,
        'logo left',
      ),
    )
  },
}

const headerHeight = (canvasElement: HTMLElement) =>
  (
    frameOf(canvasElement).querySelector('[data-part=spacer]') as HTMLElement
  ).getBoundingClientRect().height

/** A phone on its side: Log in's header is 180, so more of the form shows. */
export const LoginSideways: Story = {
  ...viewportAt(844, 390),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(frameOf(canvasElement).dataset.phase).toBe('open'),
    )
    await waitFor(() => expectPx(headerHeight(canvasElement), 180, 'header'))
    await expectHeadingInHeader(
      canvasElement,
      'Log in to Slashie',
      LOGIN_SUBTITLE,
    )
  },
}

/**
 * Short and narrow (a phone with its keyboard open): the subtitle wraps, and
 * the header grows just enough to keep the title under the logo.
 */
export const LoginShortPhone: Story = {
  ...viewportAt(360, 360),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(frameOf(canvasElement).dataset.phase).toBe('open'),
    )
    await waitFor(() =>
      expect(headerHeight(canvasElement)).toBeLessThan(224 - 1),
    )
    await expectHeadingInHeader(
      canvasElement,
      'Log in to Slashie',
      LOGIN_SUBTITLE,
    )
  },
}

/**
 * A short, narrow window on Sign up: the subtitle takes three lines, and the
 * header grows to keep the title under Back.
 */
export const SignUpShortNarrow: Story = {
  ...viewportAt(320, 400),
  args: { entry: 'register', children: signUpCard },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(frameOf(canvasElement).dataset.phase).toBe('open'),
    )
    await expectHeadingInHeader(
      canvasElement,
      'Create your account',
      SIGN_UP_SUBTITLE,
    )
  },
}

/** Desktop: a framed card the status card's width (448), never stretched. */
export const LoginDesktop: Story = {
  ...viewportAt(1366),
  play: async ({ canvasElement }) => {
    expectWindowWidth(canvasElement, 1366)
    expectPx(boxOf(frameOf(canvasElement)).width, 448, 'frame width')
    await within(canvasElement).findByRole('link', { name: 'Terms' })
    await expectHeadingInHeader(
      canvasElement,
      'Log in to Slashie',
      LOGIN_SUBTITLE,
    )
  },
}

/** Sign up on desktop: the same frame with the shorter header. */
export const SignUpDesktop: Story = {
  ...viewportAt(1366),
  args: { entry: 'register', children: signUpCard },
  play: async ({ canvasElement }) => {
    await expectHeadingInHeader(
      canvasElement,
      'Create your account',
      SIGN_UP_SUBTITLE,
    )
  },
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
    // The title waits with the sheet: in the page, not on show.
    const heading = canvasElement.querySelector(
      '[data-part=heading]',
    ) as HTMLElement
    expect(getComputedStyle(heading).opacity).toBe('0')
    expect(
      canvasElement.querySelector('[data-part=sheet]')?.hasAttribute('inert'),
    ).toBe(true)
  },
}
