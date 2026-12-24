import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'

import { NO_CHECK_SETTINGS } from '../helpers/workerSetupChecks'
import { WorkerSetupScreen } from './WorkerSetupScreen'
import {
  ZH_HK_SETUP,
  storyVerification,
  withWorkerSetup,
  withZhHk,
  workerSetupStoryForm,
} from './workerSetupStoryFixtures'

/**
 * The three verification screens inside worker setup (FE-643): ID, right to
 * work and tax details, in each state `views/checks.ts` names.
 */
const meta: Meta<typeof WorkerSetupScreen> = {
  title: 'Worker setup/Verification checks',
  component: WorkerSetupScreen,
  parameters: { layout: 'fullscreen' },
}

export default meta
type Story = StoryObj<typeof meta>

const PHONE = { viewport: { value: 'mobile1' } }
const STORING = { ...NO_CHECK_SETTINGS, storageAvailable: true }
const GATE_ON = { ...STORING, gateEnabled: true }
const flow = 'profileAndChecks' as const

/** ID, no provider yet: "coming soon", and the rail shows nine screens. */
export const IdentityComingSoon: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'identity',
      flow,
      checkSettings: STORING,
      verification: storyVerification(),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'Check your ID', level: 1 }),
    ).toBeVisible()
    await expect(canvas.getByText('Coming soon')).toBeVisible()
    await expect(canvas.getByText(/You can do this later/)).toBeVisible()
    for (const label of ['ID check', 'Right to work', 'Tax details']) {
      await expect(canvas.getAllByText(label).length).toBeGreaterThan(0)
    }
    await expect(canvas.getByRole('button', { name: /Continue/ })).toBeVisible()
  },
}

export const IdentityPending: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'identity',
      flow,
      checkSettings: { ...STORING, identityProviderAvailable: true },
      verification: storyVerification({ identity: { status: 'PENDING' } }),
    }),
  ],
}

export const IdentityVerified: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'identity',
      flow,
      checkSettings: STORING,
      verification: storyVerification({ identity: { status: 'VERIFIED' } }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Verified')).toBeVisible()
    await expect(canvas.queryByText(/You can do this later/)).toBeNull()
  },
}

export const IdentityFailed: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'identity',
      flow,
      checkSettings: STORING,
      verification: storyVerification({ identity: { status: 'FAILED' } }),
    }),
  ],
}

const PASSPORT = 'British or Irish passport: request a manual check'
const PASSPORT_NOTE = /When you continue, a Slashie admin will reach out/
const PASSPORT_NOT_OPEN =
  'British or Irish passport? Passport checks are not open yet. We will tell you when they are.'

/** Right to work, nothing sent, the passport check not offered: a share code alone. */
export const RightToWorkNotStarted: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: storyVerification(),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Not started')).toBeVisible()
    await expect(
      canvas.getByText(
        'Send us a share code from the Home Office and we will check it.',
      ),
    ).toBeVisible()
    await expect(canvas.queryByRole('radiogroup')).toBeNull()
    await expect(
      canvas.getByRole('textbox', { name: 'Share code' }),
    ).toBeVisible()
    await expect(canvas.getByText(PASSPORT_NOT_OPEN)).toBeVisible()
  },
}

const passportOpen = storyVerification({
  rightToWork: { passportAvailable: true },
})

/** The same while the API offers the passport check: two ways, the share code first. */
export const RightToWorkPassportOffered: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: passportOpen,
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Not started')).toBeVisible()
    const ways = within(
      canvas.getByRole('radiogroup', { name: 'Which one do you have?' }),
    )
    await expect(ways.getByRole('radio', { name: 'Share code' })).toBeChecked()
    await expect(ways.getByRole('radio', { name: PASSPORT })).not.toBeChecked()
    await expect(
      canvas.getByRole('textbox', { name: 'Share code' }),
    ).toBeVisible()
    await expect(canvas.queryByText(PASSPORT_NOTE)).toBeNull()
    await expect(canvas.queryByText(PASSPORT_NOT_OPEN)).toBeNull()
  },
}

/** The passport chosen: nothing to type, and what happens after Continue. */
export const RightToWorkPassport: Story = {
  ...RightToWorkPassportOffered,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('radio', { name: PASSPORT }))
    await expect(canvas.getByRole('radio', { name: PASSPORT })).toBeChecked()
    await expect(canvas.getByText(PASSPORT_NOTE)).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
    // And back: the share code field returns.
    await userEvent.click(canvas.getByRole('radio', { name: 'Share code' }))
    await expect(
      canvas.getByRole('textbox', { name: 'Share code' }),
    ).toBeVisible()
    await expect(canvas.queryByText(PASSPORT_NOTE)).toBeNull()
    await userEvent.click(canvas.getByRole('radio', { name: PASSPORT }))
  },
}

const passportForm = workerSetupStoryForm({
  rightToWorkMethod: 'MANUAL_PASSPORT',
})

/**
 * A passport check was asked for: an admin gets in touch. Nothing to send. The
 * choice stays, even when new ones are not offered: a share code can take its place.
 */
export const RightToWorkPassportBeingChecked: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: storyVerification({
        rightToWork: { status: 'PENDING', pendingMethod: 'MANUAL_PASSPORT' },
      }),
      form: passportForm,
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Being checked')).toBeVisible()
    await expect(
      canvas.getByText(
        'We have your request. A Slashie admin will reach out to complete the quick manual check of your passport.',
      ),
    ).toBeVisible()
    await expect(canvas.getByRole('radio', { name: PASSPORT })).toBeChecked()
    // It is asked for already, so nothing says Continue asks again.
    await expect(canvas.queryByText(PASSPORT_NOTE)).toBeNull()
    await expect(canvas.queryByText(PASSPORT_NOT_OPEN)).toBeNull()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/** The passport check did not pass: either way can be tried again. */
export const RightToWorkPassportFailed: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: storyVerification({
        rightToWork: {
          status: 'FAILED',
          method: 'MANUAL_PASSPORT',
          passportAvailable: true,
        },
      }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Not passed')).toBeVisible()
    await expect(
      canvas.getByText(
        'We could not confirm your right to work with your passport. Send a share code or ask for another check.',
      ),
    ).toBeVisible()
    await expect(canvas.getByRole('radio', { name: PASSPORT })).toBeVisible()
  },
}

/** The same while the passport check is not offered: only a share code can be sent. */
export const RightToWorkPassportFailedNotOffered: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: storyVerification({
        rightToWork: { status: 'FAILED', method: 'MANUAL_PASSPORT' },
      }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Not passed')).toBeVisible()
    await expect(
      canvas.getByText(
        'We could not confirm your right to work with your passport. If you have a share code, send it to us.',
      ),
    ).toBeVisible()
    await expect(canvas.queryByRole('radiogroup')).toBeNull()
    await expect(canvas.getByText(PASSPORT_NOT_OPEN)).toBeVisible()
  },
}

/** In progress: the code is with Slashie; the worker can correct it. */
export const RightToWorkBeingChecked: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: storyVerification({
        rightToWork: { status: 'PENDING', shareCode: 'W12345678' },
      }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Being checked')).toBeVisible()
    await expect(canvas.getByText('Share code sent: W12345678')).toBeVisible()
    await expect(canvas.getByLabelText('New share code')).toBeVisible()
  },
}

/** Verified with no time limit: nothing to type. */
export const RightToWorkVerified: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: storyVerification({ rightToWork: { status: 'VERIFIED' } }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Verified')).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

const TIME_LIMITED = {
  status: 'VERIFIED',
  shareCode: 'W12345678',
  expiresAt: '2027-03-04T00:00:00.000Z',
  recheckAt: '2027-02-02T00:00:00.000Z',
}

/** A time-limited right that needs a recheck: still verified, a new code is wanted. */
export const RightToWorkRecheckDue: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: GATE_ON,
      verification: storyVerification({
        gateEnabled: true,
        rightToWork: { ...TIME_LIMITED, recheckDue: true },
      }),
    }),
  ],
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
    await expect(canvas.getByLabelText('New share code')).toBeVisible()
    await expect(
      canvas.getByText('You need this before you can send quotes.'),
    ).toBeVisible()
  },
}

/** The new code is waiting; the worker stays verified until the end date. */
export const RightToWorkRenewalBeingChecked: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: GATE_ON,
      verification: storyVerification({
        gateEnabled: true,
        rightToWork: {
          ...TIME_LIMITED,
          recheckDue: true,
          renewalPending: true,
          renewalShareCode: 'WABCDEFG9',
        },
      }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('New share code sent: WABCDEFG9'),
    ).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/** The same with a passport check: no code to show, and still verified. */
export const RightToWorkPassportRenewalBeingChecked: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: GATE_ON,
      verification: storyVerification({
        gateEnabled: true,
        rightToWork: {
          ...TIME_LIMITED,
          recheckDue: true,
          renewalPending: true,
          pendingMethod: 'MANUAL_PASSPORT',
        },
      }),
      form: passportForm,
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText(/You stay verified in the meantime/),
    ).toBeVisible()
    await expect(
      canvas.getByText('Your right to work is recorded until 4 March 2027.'),
    ).toBeVisible()
    await expect(canvas.queryByRole('radiogroup')).toBeNull()
    await expect(canvas.queryByText(/share code sent/i)).toBeNull()
  },
}

export const RightToWorkFailed: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: storyVerification({ rightToWork: { status: 'FAILED' } }),
    }),
  ],
}

export const RightToWorkExpired: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: GATE_ON,
      verification: storyVerification({
        gateEnabled: true,
        rightToWork: { ...TIME_LIMITED, status: 'EXPIRED' },
      }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Expired')).toBeVisible()
    await expect(
      canvas.getByText(
        'Your right to work on record has ended. Send a new share code.',
      ),
    ).toBeVisible()
    await expect(canvas.getByLabelText('New share code')).toBeVisible()
  },
}

/** A badly typed code, after Continue. */
export const RightToWorkCodeError: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'rightToWork',
      flow,
      checkSettings: STORING,
      verification: storyVerification(),
      form: workerSetupStoryForm({ shareCode: 'ABC' }),
      fieldErrors: { shareCode: 'shareCodeInvalid' },
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText(/nine characters and starts with W/),
    ).toBeVisible()
  },
}

/** Tax details, nothing on file: NI number by default. */
export const TaxDetailsNotStarted: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'taxDetails',
      flow,
      checkSettings: STORING,
      verification: storyVerification(),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', {
        name: 'Your tax details',
        level: 1,
      }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('textbox', { name: 'National Insurance number' }),
    ).toBeVisible()
  },
}

/** UTR chosen. */
export const TaxDetailsUtr: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'taxDetails',
      flow,
      checkSettings: STORING,
      verification: storyVerification(),
      form: workerSetupStoryForm({ taxKind: 'UTR' }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('textbox', {
        name: 'Unique Taxpayer Reference (UTR)',
      }),
    ).toBeVisible()
  },
}

/** On file: says which kind, never the number. */
export const TaxDetailsOnFile: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'taxDetails',
      flow,
      checkSettings: STORING,
      verification: storyVerification({
        taxDetails: { complete: true, kind: 'NI_NUMBER' },
      }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('On file')).toBeVisible()
    await expect(
      canvas.getByText(/On file: your National Insurance number/),
    ).toBeVisible()
  },
}

/** The checks alone, for someone already a worker: three steps, ending on Done. */
export const ChecksOnlyLastStep: Story = {
  decorators: [
    withWorkerSetup({
      screen: 'taxDetails',
      flow: 'checks',
      checkSettings: GATE_ON,
      verification: storyVerification({ gateEnabled: true }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: /Done/ }),
    ).toBeVisible()
    await expect(canvas.queryByText('Review')).toBeNull()
  },
}

/** Phone: "Step 7 of 9". */
export const PhoneRightToWork: Story = {
  ...RightToWorkBeingChecked,
  globals: PHONE,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('Step 7 of 9 · Right to work'),
    ).toBeVisible()
  },
}

/** Phone, nothing sent and the passport check not offered: nothing runs off the side. */
export const PhoneRightToWorkNotStarted: Story = {
  ...RightToWorkNotStarted,
  globals: PHONE,
  play: async (context) => {
    await RightToWorkNotStarted.play?.(context)
    const page = context.canvasElement.ownerDocument.documentElement
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  },
}

/** Phone, the passport chosen: the long option wraps and nothing runs off the side. */
export const PhoneRightToWorkPassport: Story = {
  ...RightToWorkPassport,
  globals: PHONE,
  play: async (context) => {
    await RightToWorkPassport.play?.(context)
    const page = context.canvasElement.ownerDocument.documentElement
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  },
}

export const PhoneTaxDetails: Story = {
  ...TaxDetailsNotStarted,
  globals: PHONE,
  play: undefined,
}

export const PhoneIdentity: Story = {
  ...IdentityComingSoon,
  globals: PHONE,
  play: undefined,
}

export const ZhHkRightToWork: Story = {
  decorators: [...(RightToWorkRecheckDue.decorators as []), withZhHk],
  parameters: ZH_HK_SETUP,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('需要重新核實')).toBeVisible()
    await expect(canvas.getByText(/2027年3月4日/)).toBeVisible()
  },
}

export const ZhHkTaxDetails: Story = {
  decorators: [...(TaxDetailsNotStarted.decorators as []), withZhHk],
  parameters: ZH_HK_SETUP,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: '你的稅務資料', level: 1 }),
    ).toBeVisible()
  },
}

export const ZhHkPhoneIdentity: Story = {
  decorators: [...(IdentityComingSoon.decorators as []), withZhHk],
  parameters: ZH_HK_SETUP,
  globals: PHONE,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('即將推出')).toBeVisible()
  },
}

export const ZhHkPhoneRightToWorkNotStarted: Story = {
  decorators: [...(RightToWorkNotStarted.decorators as []), withZhHk],
  parameters: ZH_HK_SETUP,
  globals: PHONE,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('向我們提交英國內政部的分享碼，我們會為你查核。'),
    ).toBeVisible()
    await expect(canvas.getByText(/護照核實尚未開放/)).toBeVisible()
    await expect(canvas.queryByRole('radiogroup')).toBeNull()
  },
}

export const ZhHkPhoneRightToWorkPassport: Story = {
  decorators: [...(RightToWorkPassportOffered.decorators as []), withZhHk],
  parameters: ZH_HK_SETUP,
  globals: PHONE,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('radio', {
        name: '英國或愛爾蘭護照：申請人手核實',
      }),
    )
    await expect(canvas.getByText(/Slashie 管理員會聯絡你/)).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}
