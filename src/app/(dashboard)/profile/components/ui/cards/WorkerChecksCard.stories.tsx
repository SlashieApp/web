import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import {
  type ProfileChecksVerification,
  getProfileChecks,
} from '../../../helpers/workerChecks'
import { WorkerChecksCard } from './WorkerChecksCard'

type Over = {
  identity?: Partial<ProfileChecksVerification['identity']>
  rightToWork?: Partial<ProfileChecksVerification['rightToWork']>
  taxDetails?: Partial<ProfileChecksVerification['taxDetails']>
}

/** The card as the API states would make it (the same helper the page uses). */
function checksFor(over: Over = {}, identityProviderAvailable = false) {
  const checks = getProfileChecks({
    finishedSetup: true,
    settings: {
      gateEnabled: false,
      storageAvailable: true,
      identityProviderAvailable,
    },
    verification: {
      identity: {
        status: 'NOT_STARTED',
        providerAvailable: identityProviderAvailable,
        ...over.identity,
      },
      rightToWork: {
        status: 'NOT_STARTED',
        method: null,
        pendingMethod: null,
        expiresAt: null,
        recheckDue: false,
        renewalPending: false,
        passportAvailable: false,
        ...over.rightToWork,
      },
      taxDetails: { complete: false, ...over.taxDetails },
    },
  })
  if (!checks) throw new Error('story checks missing')
  return checks
}

const meta = {
  title: 'Dashboard/Profile/WorkerChecksCard',
  component: WorkerChecksCard,
  parameters: { layout: 'padded' },
  args: { checks: checksFor() },
} satisfies Meta<typeof WorkerChecksCard>

export default meta
type Story = StoryObj<typeof meta>

/** Nothing sent yet: ID is coming soon, two checks to finish. */
export const NothingSent: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'Your checks' }),
    ).toBeVisible()
    await expect(
      canvas.getByText(
        'Only you can see this. Customers see only the Verified tick.',
      ),
    ).toBeVisible()
    const rows = canvas.getAllByRole('listitem')
    await expect(rows).toHaveLength(3)
    await expect(within(rows[0]).getByText('ID check')).toBeVisible()
    await expect(within(rows[0]).getByText('Coming soon')).toBeVisible()
    await expect(within(rows[1]).getByText('Right to work')).toBeVisible()
    await expect(within(rows[1]).getByText('Not started')).toBeVisible()
    await expect(within(rows[2]).getByText('Tax details')).toBeVisible()
    await expect(within(rows[2]).getByText('Not started')).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Finish checks' }),
    ).toHaveAttribute('href', '/worker/setup?checks=1')
  },
}

/** A code is with us: nothing for the worker to do, so the link is "View checks". */
export const BeingChecked: Story = {
  args: {
    checks: checksFor({
      rightToWork: { status: 'PENDING' },
      taxDetails: { complete: true },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Being checked')).toBeVisible()
    await expect(canvas.getByText('On file')).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'View checks' }),
    ).toHaveAttribute('href', '/worker/setup?checks=1')
    await expect(
      canvas.queryByRole('link', { name: 'Finish checks' }),
    ).toBeNull()
  },
}

/** A passport check was asked for (BE-174): the card says who gets in touch. */
export const PassportBeingChecked: Story = {
  args: {
    checks: checksFor({
      rightToWork: { status: 'PENDING', pendingMethod: 'MANUAL_PASSPORT' },
      taxDetails: { complete: true },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Being checked')).toBeVisible()
    await expect(
      canvas.getByText(
        'We have your request. A Slashie admin will reach out to complete the quick manual check of your passport.',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'View checks' }),
    ).toBeVisible()
  },
}

/** The passport check did not pass, and it is offered: either way can be tried again. */
export const PassportNotPassed: Story = {
  args: {
    checks: checksFor({
      rightToWork: {
        status: 'FAILED',
        method: 'MANUAL_PASSPORT',
        passportAvailable: true,
      },
      taxDetails: { complete: true },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Not passed')).toBeVisible()
    await expect(
      canvas.getByText(
        'We could not confirm your right to work with your passport. Send a share code or ask for another check.',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Finish checks' }),
    ).toBeVisible()
  },
}

/** The same while the passport check is not offered: the card asks for a share code alone. */
export const PassportNotPassedNotOffered: Story = {
  args: {
    checks: checksFor({
      rightToWork: { status: 'FAILED', method: 'MANUAL_PASSPORT' },
      taxDetails: { complete: true },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Not passed')).toBeVisible()
    await expect(
      canvas.getByText(
        'We could not confirm your right to work with your passport. If you have a share code, send it to us.',
      ),
    ).toBeVisible()
  },
}

/** Passed, with a time-limited right: the end date shows. */
export const VerifiedWithEndDate: Story = {
  args: {
    checks: checksFor({
      rightToWork: { status: 'VERIFIED', expiresAt: '2027-03-04T00:00:00Z' },
      taxDetails: { complete: true },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Verified')).toBeVisible()
    await expect(
      canvas.getByText('Your right to work is recorded until 4 March 2027.'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'View checks' }),
    ).toBeVisible()
  },
}

/** The right to work ends soon: "Recheck needed", why, and the date. */
export const RecheckNeeded: Story = {
  args: {
    checks: checksFor({
      rightToWork: {
        status: 'VERIFIED',
        recheckDue: true,
        expiresAt: '2027-03-04T00:00:00Z',
      },
      taxDetails: { complete: true },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Recheck needed')).toBeVisible()
    await expect(
      canvas.getByText(
        'Your right to work ends soon. Send a new share code to keep quoting after that date.',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByText('Your right to work is recorded until 4 March 2027.'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Finish checks' }),
    ).toBeVisible()
  },
}

/** The code did not pass: say so and ask for a new one. */
export const NotPassed: Story = {
  args: {
    checks: checksFor({
      rightToWork: { status: 'FAILED' },
      taxDetails: { complete: true },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Not passed')).toBeVisible()
    await expect(
      canvas.getByText(
        'We could not confirm your right to work with that share code. Get a new code and send it again.',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Finish checks' }),
    ).toBeVisible()
  },
}

/** The right on record has ended. */
export const Expired: Story = {
  args: {
    checks: checksFor({
      rightToWork: { status: 'EXPIRED', expiresAt: '2026-11-01T00:00:00Z' },
      taxDetails: { complete: true },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Expired')).toBeVisible()
    await expect(
      canvas.getByText(
        'Your right to work on record has ended. Send a new share code.',
      ),
    ).toBeVisible()
  },
}

/** Suspended: the statuses stay, the link goes. */
export const ReadOnly: Story = {
  args: { readOnly: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Coming soon')).toBeVisible()
    await expect(canvas.queryByRole('link')).toBeNull()
  },
}

/** Traditional Chinese on a phone: nothing is cut off or runs off the side. */
export const RecheckNeededZhPhone: Story = {
  args: RecheckNeeded.args,
  parameters: {
    ...viewportAt(390).parameters,
    nextjs: { navigation: { pathname: '/zh-hk/profile' } },
  },
  globals: viewportAt(390).globals,
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: '你的核實' }),
    ).toBeVisible()
    await expect(canvas.getByText('需要重新核實')).toBeVisible()
    await expect(canvas.getByText('即將推出')).toBeVisible()
    await expect(canvas.getByText('已存檔')).toBeVisible()
    await expect(canvas.getByRole('link', { name: '完成核實' })).toBeVisible()
    await expect(
      canvasElement.ownerDocument.documentElement.scrollWidth,
    ).toBeLessThanOrEqual(390)
  },
}
