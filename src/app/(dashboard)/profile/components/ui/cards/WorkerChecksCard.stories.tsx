import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  type StoryResponse,
  withSession,
} from '@/app/(auth)/helpers/authStoryDecorator'
import {
  storyWorkerDraft,
  storyWorkerMe,
} from '@/app/(auth)/helpers/authStoryFixtures'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import ProfileWorkerChecks from '../../../graphql/ProfileWorkerChecks.gql'
import {
  type ProfileChecksVerification,
  getProfileChecks,
} from '../../../helpers/workerChecks'
import { WorkerChecksCard, WorkerChecksSection } from './WorkerChecksCard'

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
        'We couldn’t confirm your right to work with your passport. Send a share code or ask for another check.',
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
        'We couldn’t confirm your right to work with your passport. If you have a share code, send it to us.',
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
        'We couldn’t confirm your right to work with that share code. Get a new code and send it again.',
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

/** What the API answers the card's query for a worker with nothing sent yet. */
function checksAnswer({ offered = true } = {}) {
  return {
    me: {
      __typename: 'User',
      id: 'me',
      worker: {
        __typename: 'Worker',
        id: 'worker',
        verification: {
          __typename: 'WorkerVerification',
          identity: {
            __typename: 'WorkerIdentityCheck',
            status: 'NOT_STARTED',
            providerAvailable: false,
          },
          rightToWork: {
            __typename: 'WorkerRightToWorkCheck',
            status: 'NOT_STARTED',
            method: null,
            pendingMethod: null,
            expiresAt: null,
            recheckDue: false,
            renewalPending: false,
            passportAvailable: false,
          },
          taxDetails: {
            __typename: 'WorkerTaxDetailsCheck',
            complete: false,
          },
        },
      },
    },
    workerVerificationSettings: {
      __typename: 'WorkerVerificationSettings',
      gateEnabled: false,
      storageAvailable: offered,
      identityProviderAvailable: false,
    },
  }
}

const offline: StoryResponse = { kind: 'networkError' }

/**
 * The section on a story API whose answer the story can change, as a
 * connection that comes back would.
 */
function section(
  first: StoryResponse,
  {
    me = storyWorkerMe(),
    seeded = false,
  }: { me?: ReturnType<typeof storyWorkerMe>; seeded?: boolean } = {},
) {
  const api = { answer: first, asked: 0 }
  const story: Story = {
    beforeEach: () => {
      api.answer = first
      api.asked = 0
    },
    decorators: [
      withSession({
        me,
        responses: {
          get ProfileWorkerChecks() {
            api.asked += 1
            return api.answer
          },
        },
        seed: seeded
          ? (client) =>
              client.writeQuery({
                query: ProfileWorkerChecks,
                data: checksAnswer(),
              })
          : undefined,
      }),
    ],
    render: () => <WorkerChecksSection me={me} />,
  }
  return { api, story }
}

/** Long enough for an answer to reach the page. */
const answered = () => new Promise((resolve) => setTimeout(resolve, 100))

const FAILED = 'Couldn’t load your checks.'

const lost = section(offline)

/**
 * The load failed: the card stays and says so. Try again keeps its name and
 * the focus while it asks; once it works the card takes the focus.
 */
export const LoadFailed: Story = {
  ...lost.story,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const said = await canvas.findByRole('alert')
    await expect(said).toHaveTextContent(FAILED)
    await expect(
      canvas.getByRole('heading', { name: 'Your checks' }),
    ).toBeVisible()
    const retry = canvas.getByRole('button', { name: 'Try again' })

    lost.api.answer = { ...offline, afterMs: 200 }
    await userEvent.click(retry)
    await expect(retry).toHaveAttribute('aria-disabled', 'true')
    await expect(retry).toHaveAccessibleName('Try again')
    await expect(retry).toHaveFocus()
    await expect(canvas.getByRole('alert')).toHaveTextContent(FAILED)
    await waitFor(() =>
      expect(retry).not.toHaveAttribute('aria-disabled', 'true'),
    )
    await expect(retry).toHaveFocus()
    // A new node, so a screen reader says it again.
    await expect(canvas.getByRole('alert')).not.toBe(said)

    lost.api.answer = { kind: 'data', data: checksAnswer(), afterMs: 100 }
    await userEvent.keyboard('{Enter}')
    await expect(
      await canvas.findByRole('link', { name: 'Finish checks' }),
    ).toBeVisible()
    await expect(canvas.queryByRole('alert')).toBeNull()
    await waitFor(() =>
      expect(canvas.getByRole('region', { name: 'Your checks' })).toHaveFocus(),
    )
  },
}

const gone = section(offline)

/** Asked again, the checks are not offered: the card goes, the page takes the focus. */
export const LoadFailedThenNotOffered: Story = {
  ...gone.story,
  render: () => (
    <main id="main-content" tabIndex={-1}>
      <WorkerChecksSection me={storyWorkerMe()} />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const retry = await canvas.findByRole('button', { name: 'Try again' })
    gone.api.answer = {
      kind: 'data',
      data: checksAnswer({ offered: false }),
      afterMs: 100,
    }
    await userEvent.click(retry)
    await waitFor(() => expect(canvas.getByRole('main')).toHaveFocus())
    await expect(canvas.queryByRole('heading')).toBeNull()
  },
}

const stale = section({ ...offline, afterMs: 20 }, { seeded: true })

/** Only the refresh failed: the answer from before stays, with no notice. */
export const RefreshFailed: Story = {
  ...stale.story,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => expect(stale.api.asked).toBeGreaterThan(0))
    await answered()
    await expect(
      canvas.getByRole('link', { name: 'Finish checks' }),
    ).toBeVisible()
    await expect(canvas.queryByText(FAILED)).toBeNull()
  },
}

/** Asked, answered, and nothing on the page. */
const showsNothing = (
  { api, story }: ReturnType<typeof section>,
  { asks = true } = {},
): Story => ({
  ...story,
  play: async ({ canvasElement }) => {
    if (asks) await waitFor(() => expect(api.asked).toBeGreaterThan(0))
    await answered()
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('heading')).toBeNull()
    await expect(canvas.queryByRole('alert')).toBeNull()
  },
})

/** The first answer is on its way. */
export const FirstLoad: Story = showsNothing(
  section({ ...offline, afterMs: 60_000 }),
)

/** The API says the checks are not offered. */
export const NotOffered: Story = showsNothing(
  section({ kind: 'data', data: checksAnswer({ offered: false }) }),
)

/** An API older than the website: not a fault for the reader. */
export const OlderApi: Story = showsNothing(
  section({
    kind: 'graphqlError',
    code: 'GRAPHQL_VALIDATION_FAILED',
    message: 'Cannot query field "verification" on type "Worker".',
  }),
)

/** Setup not finished: the card does not ask at all. */
export const SetupNotFinished: Story = showsNothing(
  section(offline, {
    me: storyWorkerMe({ worker: storyWorkerDraft() }),
  }),
  { asks: false },
)
