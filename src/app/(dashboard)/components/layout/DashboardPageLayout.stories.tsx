import { Box, Stack, Text } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { usePathname } from '@storybook/nextjs-vite/navigation.mock'
import { type ReactNode, useState } from 'react'
import { LuInfo, LuUser } from 'react-icons/lu'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { withSession } from '@/app/(auth)/helpers/authStoryDecorator'
import { storyMe, storyWorkerMe } from '@/app/(auth)/helpers/authStoryFixtures'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { PageLayoutBody } from '@ui'

import { DashboardPageLayout } from './DashboardPageLayout'
import { DashboardSectionCard } from './DashboardSectionCard'
import { expectColumnPage, expectWidePage } from './pageRules.testing'

const cards = (
  <>
    <DashboardSectionCard
      title="Contact"
      description="How Slashie reaches you."
      icon={<LuUser size={18} aria-hidden />}
    >
      <Text fontSize="sm" color="text.muted">
        Main column content.
      </Text>
    </DashboardSectionCard>
    <DashboardSectionCard
      title="Login and security"
      description="How you log in."
      icon={<LuInfo size={18} aria-hidden />}
    >
      <Text fontSize="sm" color="text.muted">
        More main column content.
      </Text>
    </DashboardSectionCard>
  </>
)

const sidebar = (
  <DashboardSectionCard title="Visibility" description="Who can find you.">
    <Stack gap={2}>
      <Text fontSize="sm">Private profile</Text>
    </Stack>
  </DashboardSectionCard>
)

/** The page the story is on: the settings home reads its section from it. */
const at = (pathname: string) => ({
  nextjs: { navigation: { pathname } },
})

const meta = {
  title: 'Dashboard/Shared/DashboardPageLayout',
  component: DashboardPageLayout,
  parameters: { layout: 'padded', ...at('/account') },
  args: { children: <PageLayoutBody>{cards}</PageLayoutBody> },
} satisfies Meta<typeof DashboardPageLayout>

export default meta
type Story = StoryObj<typeof meta>

const sectionsOf = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('navigation', { name: /Settings|設定/ })

const linkNames = (canvasElement: HTMLElement) =>
  within(sectionsOf(canvasElement))
    .getAllByRole('link')
    .map((link) => link.textContent)

const pillOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-settings-pill]') as HTMLElement

/** The white pill is on this section's link. */
function expectPillOn(canvasElement: HTMLElement, name: string) {
  const link = within(sectionsOf(canvasElement)).getByRole('link', { name })
  const pill = pillOf(canvasElement).getBoundingClientRect()
  const box = link.getBoundingClientRect()
  expect(Math.abs(pill.left - box.left)).toBeLessThan(1)
  expect(Math.abs(pill.width - box.width)).toBeLessThan(1)
}

/**
 * A worker on Account: one top, "Settings", with a link to each of the three
 * sections. The one that is showing is the current page, on a white pill.
 */
export const Worker: Story = {
  decorators: [withSession({ me: storyWorkerMe() })],
  ...viewportAt(1366),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { level: 1, name: 'Settings' }),
    ).toBeVisible()
    await expect(canvas.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    await expect(canvas.getByRole('button', { name: 'Go back' })).toBeVisible()
    await expect(linkNames(canvasElement)).toEqual([
      'Profile',
      'Account',
      'Plan & billing',
    ])
    const links = within(sectionsOf(canvasElement)).getAllByRole('link')
    await expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/profile',
      '/account',
      '/billing',
    ])
    await expect(
      links.map((link) => link.getAttribute('aria-current')),
    ).toEqual([null, 'page', null])
    expectPillOn(canvasElement, 'Account')
    expectColumnPage(canvasElement, 1366)
  },
}

/** Profile's body is wide, with a rail; the top is the same. */
export const Wide: Story = {
  ...viewportAt(1366),
  parameters: { ...viewportAt(1366).parameters, ...at('/profile') },
  decorators: [withSession({ me: storyWorkerMe() })],
  args: {
    children: (
      <PageLayoutBody width="wide" sidebar={sidebar}>
        {cards}
      </PageLayoutBody>
    ),
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectPillOn(canvasElement, 'Profile')
    expectWidePage(canvasElement, 1366)
  },
}

/** A customer has no plan: Profile and Account, as in the account menu. */
export const Customer: Story = {
  decorators: [withSession({ me: storyMe() })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    await expect(linkNames(canvasElement)).toEqual(['Profile', 'Account'])
  },
}

/** A customer who came to Plan & billing from Pricing sees where they are. */
export const CustomerOnBilling: Story = {
  parameters: at('/billing'),
  decorators: [withSession({ me: storyMe() })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    await expect(linkNames(canvasElement)).toEqual([
      'Profile',
      'Account',
      'Plan & billing',
    ])
    expectPillOn(canvasElement, 'Plan & billing')
  },
}

/** A small phone: all three fit across the row, each 44 tall to press. */
export const SmallPhone: Story = {
  decorators: [withSession({ me: storyWorkerMe() })],
  ...viewportAt(320),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    const nav = sectionsOf(canvasElement)
    await expect(nav.scrollWidth).toBeLessThanOrEqual(nav.clientWidth)
    await expect(nav.getBoundingClientRect().height).toBe(44)
    for (const link of within(nav).getAllByRole('link')) {
      const area = getComputedStyle(link, '::before')
      await expect(Number.parseFloat(area.height)).toBeGreaterThanOrEqual(44)
    }
    expectColumnPage(canvasElement, 320)
  },
}

/** Traditional Chinese: the menu's own words. */
export const ZhHk: Story = {
  ...viewportAt(390),
  parameters: { ...viewportAt(390).parameters, ...at('/zh-hk/billing') },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
    withSession({ me: storyWorkerMe() }),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('heading', {
        level: 1,
        name: '設定',
      }),
    ).toBeVisible()
    await expect(linkNames(canvasElement)).toEqual([
      '個人檔案',
      '帳戶',
      '方案與帳單',
    ])
    const open = within(canvasElement).getByRole('link', { name: '方案與帳單' })
    await expect(open).toHaveAttribute('aria-current', 'page')
    await expect(open).toHaveAttribute('href', '/zh-hk/billing')
  },
}

/** Story-only: a button that moves the address on, as a section link does. */
function Sections() {
  const [path, setPath] = useState('/profile')
  usePathname.mockImplementation(() => path)
  return (
    <>
      <button type="button" onClick={() => setPath('/account')}>
        Go to Account
      </button>
      <DashboardPageLayout>
        <PageLayoutBody>
          <Text>Body of {path}</Text>
        </PageLayoutBody>
      </DashboardPageLayout>
    </>
  )
}

/**
 * The first body is just there; the one that replaces it fades in with a small
 * rise, under a top that stays.
 */
export const SwitchingSections: Story = {
  decorators: [withSession({ me: storyWorkerMe() })],
  beforeEach: () => () => {
    usePathname.mockRestore()
  },
  render: () => <Sections />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const heading = await canvas.findByRole('heading', { level: 1 })
    const running = (text: string) =>
      canvas
        .getByText(text)
        .closest('[data-page-layout-column]')
        ?.parentElement?.getAnimations() ?? []
    await expect(running('Body of /profile')).toEqual([])
    await userEvent.click(canvas.getByRole('button', { name: 'Go to Account' }))
    const [swap] = running('Body of /account') as CSSAnimation[]
    await expect(swap?.animationName).toBe('thread-body-in')
    await expect((swap?.effect as KeyframeEffect).getKeyframes()).toHaveLength(
      2,
    )
    await expect(canvas.getByRole('heading', { level: 1 })).toBe(heading)
  },
}

/** The pill slides to a pressed section. A row that changes size takes it along at once. */
export const PillGoesWithTheRow: Story = {
  ...SwitchingSections,
  ...viewportAt(390),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { level: 1 })
    const pill = pillOf(canvasElement)
    const width = pill.offsetWidth
    sectionsOf(canvasElement).style.width = '320px'
    await waitFor(() => expect(pill.offsetWidth).not.toBe(width))
    await expect(pill.getAnimations()).toEqual([])
    expectPillOn(canvasElement, 'Profile')

    await userEvent.click(canvas.getByRole('button', { name: 'Go to Account' }))
    await expect(pill.getAnimations()).not.toEqual([])
    await waitFor(() => expectPillOn(canvasElement, 'Account'))
  },
}

/** Story-only scroll pane, as the app shell's `main`, started past the title. */
function ScrolledPane({ children }: { children: ReactNode }) {
  return (
    <Box
      ref={(node: HTMLDivElement | null) => {
        if (!node) return
        requestAnimationFrame(() => {
          node.scrollTop = 200
        })
      }}
      h="420px"
      overflowY="auto"
      overflowX="clip"
      bg="bg.canvas"
    >
      {children}
      <Box h="1200px" />
    </Box>
  )
}

/** Scrolled: the title has collapsed into the dark bar; the sections scrolled away. */
export const Scrolled: Story = {
  decorators: [
    (Story) => (
      <ScrolledPane>
        <Story />
      </ScrolledPane>
    ),
    withSession({ me: storyWorkerMe() }),
  ],
  play: async ({ canvasElement }) => {
    const barTitle = () =>
      canvasElement.querySelector(
        '[data-sticky-header-bar-title]',
      ) as HTMLElement
    await waitFor(() => expect(getComputedStyle(barTitle()).opacity).toBe('1'))
    await expect(
      within(canvasElement).getByRole('button', { name: 'Go back' }),
    ).toBeVisible()
    await expect(
      within(canvasElement).getAllByRole('heading', { level: 1 }),
    ).toHaveLength(1)
  },
}
