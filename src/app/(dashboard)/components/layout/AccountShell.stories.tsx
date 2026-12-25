import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import { withSession } from '@/app/(auth)/helpers/authStoryDecorator'
import { storyMe, storyWorkerMe } from '@/app/(auth)/helpers/authStoryFixtures'

import { AccountShell } from './AccountShell'
import { DashboardPageLayout } from './DashboardPageLayout'

const meta = {
  title: 'Dashboard/Shared/AccountShell',
  component: AccountShell,
  parameters: {
    layout: 'fullscreen',
    nextjs: { navigation: { pathname: '/account' } },
  },
  args: {
    children: <DashboardPageLayout>Page body</DashboardPageLayout>,
  },
} satisfies Meta<typeof AccountShell>

export default meta
type Story = StoryObj<typeof meta>

/** Worker signed in: header with the account menu, page body, legal footer. */
export const Worker: Story = {
  args: { hasSession: true },
  decorators: [withSession({ me: storyWorkerMe() })],
}

/** Customer signed in: the account menu offers the worker upsell. */
export const Customer: Story = {
  args: { hasSession: true },
  decorators: [withSession({ me: storyMe() })],
}

/** A session cookie exists but `me` has not loaded: account slot skeletons. */
export const SessionLoading: Story = {
  args: { hasSession: true },
  decorators: [withSession({ token: true, authLoading: true })],
}

/** No session: guest header with Log in and Sign up. */
export const Guest: Story = {
  decorators: [withSession()],
}

/** Phones: the bottom navigation replaces the header links. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  args: { hasSession: true },
  decorators: [withSession({ me: storyWorkerMe() })],
  // The three section tabs fit a 320 phone, each label inside its own tab.
  play: async ({ canvasElement }) => {
    const tab = await within(canvasElement).findByRole('link', {
      name: 'Plan & billing',
    })
    const list = tab.closest('ul') as HTMLElement
    for (const item of list.children) {
      const link = item.firstElementChild as HTMLElement
      await expect(link.scrollWidth).toBeLessThanOrEqual(item.clientWidth)
    }
  },
}
