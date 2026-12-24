import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import { withSession } from '@/app/(auth)/helpers/authStoryDecorator'
import {
  storyMe,
  storyWorker,
  storyWorkerDraft,
  storyWorkerMe,
} from '@/app/(auth)/helpers/authStoryFixtures'
import type { MeSnapshot } from '@/app/(auth)/store/user'
import { DashboardPageLayout } from '@/app/(dashboard)/components/layout/DashboardPageLayout'
import { expectWidePage } from '@/app/(dashboard)/components/layout/pageRules.testing'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { ProfileScreen } from './ProfileScreen'

const screenFor = (me: MeSnapshot): Story => ({
  decorators: [withSession({ me })],
})

const meta = {
  title: 'Dashboard/Profile/ProfileScreen',
  component: ProfileScreen,
  parameters: {
    layout: 'padded',
    nextjs: { navigation: { pathname: '/profile' } },
  },
  // In the settings home, as the group's layout draws it.
  render: (args) => (
    <DashboardPageLayout>
      <ProfileScreen {...args} />
    </DashboardPageLayout>
  ),
} satisfies Meta<typeof ProfileScreen>

export default meta
type Story = StoryObj<typeof meta>

/** `customer`: hero with the public link, the worker invitation, Visibility. */
export const Customer: Story = {
  ...screenFor(storyMe()),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { level: 1, name: 'Settings' }),
    ).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Profile' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(
      canvas.getByRole('link', { name: /View public profile/ }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Become a worker' }),
    ).toBeVisible()
    // Contact lives on Account now.
    await expect(canvas.queryByText('sam.carter@example.com')).toBeNull()
  },
}

/** `customerHidden`: private; only you can open the preview ("See what others see"). */
export const CustomerHidden: Story = {
  ...screenFor(storyMe({ settings: { isProfilePrivate: true } })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Hidden')).toBeVisible()
    await expect(
      canvas.queryByRole('link', { name: /View public profile/ }),
    ).toBeNull()
    await expect(
      canvas.getByRole('link', { name: /See what others see/ }),
    ).toHaveAttribute('href', '/profile/user-story')
  },
}

/** `workerSetup`: the draft, and Continue setup as the next step. */
export const WorkerSetup: Story = {
  ...screenFor(storyWorkerMe({ worker: storyWorkerDraft() })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Setup in progress')).toBeVisible()
    await expect(
      canvas.getAllByRole('link', { name: 'Continue setup' }).length,
    ).toBeGreaterThan(0)
    await expect(
      canvas.queryByRole('link', { name: /View public profile/ }),
    ).toBeNull()
  },
}

/** `workerHidden`: the API says HIDDEN; editable, with the owner preview link. */
export const WorkerHidden: Story = {
  ...screenFor(storyWorkerMe({ settings: { isProfilePrivate: true } })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The hero badge and the worker card's badge.
    await expect(await canvas.findAllByText('Hidden')).toHaveLength(2)
    await expect(canvas.getByRole('button', { name: 'Edit' })).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: /See what others see/ }),
    ).toHaveAttribute('href', '/profile/user-story')
  },
}

const checksNeededMe = (overrides: Parameters<typeof storyWorkerMe>[0] = {}) =>
  storyWorkerMe({
    worker: storyWorker({ hiddenForVerification: true }),
    ...overrides,
  })

/**
 * `workerChecksNeeded` (FE-661): the profile is hidden until the checks are
 * complete. Finish checks is the next step, and nothing says "Published".
 */
export const WorkerChecksNeeded: Story = {
  ...screenFor(checksNeededMe()),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Action required')).toBeVisible()
    await expect(
      canvas.getAllByText(
        'Customers cannot see your profile until your checks are complete.',
      ).length,
    ).toBeGreaterThan(0)
    const [finish] = canvas.getAllByRole('link', { name: 'Finish checks' })
    await expect(finish).toHaveAttribute('href', '/worker/setup?checks=1')
    // The worker card says Hidden, not Published.
    await expect(canvas.getByText('Hidden')).toBeVisible()
    await expect(canvas.queryByText('Published')).toBeNull()
    await expect(
      canvas.getByRole('link', { name: /See what others see/ }),
    ).toBeVisible()
  },
}

/** Private and missing checks: the checks come first (FE-661). */
export const WorkerChecksNeededAndPrivate: Story = {
  ...screenFor(
    checksNeededMe({
      settings: { isProfilePrivate: true },
      phoneVerified: false,
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      (await canvas.findAllByRole('link', { name: 'Finish checks' })).length,
    ).toBeGreaterThan(0)
    await expect(
      canvas.queryByRole('link', { name: 'Verify phone' }),
    ).toBeNull()
  },
}

/** The same on a phone: the next step comes first, above the hero. */
export const WorkerChecksNeededPhone: Story = {
  ...screenFor(checksNeededMe()),
  ...viewportAt(390),
  play: async ({ canvasElement }) => {
    const links = await within(canvasElement).findAllByRole('link', {
      name: 'Finish checks',
    })
    await expect(links.some((link) => link.checkVisibility())).toBe(true)
    expectWidePage(canvasElement, 390)
  },
}

/** The same in Traditional Chinese, on a phone. */
export const WorkerChecksNeededZhHk: Story = {
  ...viewportAt(390),
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/profile' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
    withSession({ me: checksNeededMe() }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      (await canvas.findAllByText('完成你的核實')).length,
    ).toBeGreaterThan(0)
    await expect(
      canvas.getAllByText('完成核實之前，顧客不會看到你的個人檔案。').length,
    ).toBeGreaterThan(0)
    const [finish] = canvas.getAllByRole('link', { name: '完成核實' })
    await expect(finish).toHaveAttribute(
      'href',
      expect.stringContaining('/worker/setup?checks=1'),
    )
  },
}

/** `workerVerifyPhone`: Verify phone as the next step, to Account. */
export const WorkerVerifyPhone: Story = {
  ...screenFor(storyWorkerMe({ phoneVerified: false })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Action required')).toBeVisible()
    const [verify] = canvas.getAllByRole('link', { name: 'Verify phone' })
    await expect(verify).toHaveAttribute('href', '/account#contact')
  },
}

/** `workerReady`: nothing pending; to-dos sit in the worker card. */
export const WorkerReady: Story = {
  ...screenFor(storyWorkerMe()),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Worker active')).toBeVisible()
    await expect(canvas.queryByText('Your next step')).toBeNull()
    await expect(canvas.getByText('Published')).toBeVisible()
    await expect(canvas.getByText('To do')).toBeVisible()
  },
}

/** Suspended: read only, no next step, the switch disabled. */
export const Suspended: Story = {
  ...screenFor(storyWorkerMe({ disabled: true, phoneVerified: false })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Action required')).toBeVisible()
    await expect(canvas.queryByText('Your next step')).toBeNull()
    await expect(canvas.queryByRole('button', { name: 'Edit' })).toBeNull()
    await expect(
      canvas.getByRole('checkbox', { name: 'Private profile' }),
    ).toBeDisabled()
  },
}

/** zh-HK: views, hero and cards in Traditional Chinese. */
export const ZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/profile' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
    withSession({ me: storyWorkerMe() }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { level: 1, name: '設定' }),
    ).toBeVisible()
    await expect(canvas.getByText('工作者已啟用')).toBeVisible()
    await expect(canvas.getByText('可見度')).toBeVisible()
  },
}

/** Phones: the next step comes first, above the hero. */
export const Phone: Story = {
  ...screenFor(storyWorkerMe({ phoneVerified: false })),
  ...viewportAt(390),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Go back' }),
    ).toBeVisible()
    const steps = canvas.getAllByText('Your next step')
    await expect(steps.some((step) => step.checkVisibility())).toBe(true)
    expectWidePage(canvasElement, 390)
  },
}

/**
 * Desktop (R2, R4): a wide page. The header starts on the logo line and spans
 * the container, and the page fills it, logo line to menu line, with the rail
 * on the right from lg. It does not take the 720 column.
 */
export const Tablet: Story = {
  ...screenFor(storyWorkerMe()),
  ...viewportAt(1024),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectWidePage(canvasElement, 1024)
  },
}

export const Desktop: Story = {
  ...screenFor(storyWorkerMe()),
  ...viewportAt(1366),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectWidePage(canvasElement, 1366)
  },
}

export const DesktopWide: Story = {
  ...screenFor(storyMe()),
  ...viewportAt(1920),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectWidePage(canvasElement, 1920)
  },
}

/** Editing: Edit on the worker card opens the drawer. */
export const EditWorker: Story = {
  ...screenFor(storyWorkerMe()),
  args: { initialEditSection: 'worker' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', {
        name: 'Edit worker profile',
      }),
    ).toBeInTheDocument()
  },
}
