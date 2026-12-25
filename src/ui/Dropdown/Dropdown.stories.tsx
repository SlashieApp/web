import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import {
  Currency,
  LoginMethod,
  UserLanguage,
  WorkerPublishState,
  WorkerSubscriptionStatus,
} from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { type MeSnapshot, useUserStore } from '@/app/(auth)/store/user'
import { phone390 } from '@/app/(dashboard)/components/ui/dialogSpacing.testing'
import { desktop1280 } from '@/app/(stepflow)/stepFlowSpacing.testing'
import { openDrawer } from '@/ui/Drawer/drawerSpacing.testing'
import { AccountMenu } from '@/ui/Header/account/AccountMenu'

import { Button } from '../Button'
import { Input } from '../Input'
import { Link } from '../Link'
import { Modal } from '../Modal'

import { Dropdown, useDropdownClose } from './Dropdown'
import {
  expectFirstRowUnderTitle,
  expectPanelPadding,
  expectRowsAreRows,
  openPopover,
  panelOf,
  settled,
  textLeft,
} from './menuSpacing.testing'

const accountMenuMe: MeSnapshot = {
  id: 'user-1',
  email: 'sam@example.com',
  emailVerified: true,
  phoneVerified: true,
  phoneVerifiedAt: '2024-06-01T00:00:00.000Z',
  createdAt: '2024-01-01T00:00:00.000Z',
  disabled: false,
  enabledLoginMethods: [LoginMethod.Password],
  deletionBlockers: [],
  savedWorkers: [],
  profile: {
    name: 'Sam Carter',
    contactNumber: '+447700900123',
    avatarUrl: null,
    dateOfBirth: '1990-01-01T00:00:00.000Z',
    defaultPreferredContactMethod: null,
    emailVerified: true,
    phoneVerified: true,
  },
  settings: {
    isProfilePrivate: false,
    language: UserLanguage.En,
    marketingEmails: false,
    acceptsQuoteInvitations: true,
  },
  workerEligibility: true,
  membership: {
    planName: 'Slashie Pro',
    subscriptionStatus: WorkerSubscriptionStatus.Trialing,
    hasPro: true,
    cancelAtPeriodEnd: false,
    canceledAt: null,
    freeQuotesPerMonth: 3,
    quotesUsedThisMonth: 0,
    quotesRemainingThisMonth: 3,
    trialEndsAt: '2026-12-09T00:00:00.000Z',
    currentPeriodEnd: '2026-12-09T00:00:00.000Z',
    canStartTrial: false,
    canManageBilling: true,
    canUpgrade: false,
  },
  worker: {
    id: 'worker-1',
    legalName: 'Sam Carter',
    bio: 'Handyman covering North London.',
    tagline: 'Reliable local help',
    yearsExperience: 8,
    skills: ['Plumbing', 'Assembly'],
    qualifications: [],
    portfolioUrls: [],
    preferredPaymentMethods: [],
    preferredLocation: {
      address: 'London',
      lat: 51.5074,
      lng: -0.1278,
      name: 'London',
    },
    setupProgress: {
      currentSubStep: 'review.submit',
      completedSubSteps: ['review.submit'],
      isComplete: true,
    },
    publishState: WorkerPublishState.Published,
    hiddenForVerification: false,
    profileGaps: [],
    isVerified: true,
    locationAddress: 'London',
    locationLat: 51.5074,
    locationLng: -0.1278,
    earnings: { pending: { amount: 120, currency: Currency.Gbp } },
  },
}

function ChevronDown() {
  return (
    <Text as="span" fontSize="xs" aria-hidden>
      ▾
    </Text>
  )
}

const navItem = {
  display: 'block',
  px: 3,
  py: 2,
  borderRadius: 'md',
  fontSize: 'sm',
  fontWeight: 600,
  color: 'text.default',
  cursor: 'pointer',
  _hover: { bg: 'bg.subtle' },
} as const

const linkItem = {
  display: 'block',
  px: 3,
  py: 2,
  borderRadius: 'md',
  fontSize: 'sm',
  fontWeight: 600,
  color: 'text.default',
  _hover: { bg: 'bg.subtle', textDecoration: 'none' },
} as const

function DropdownMenuItem({ children }: { children: React.ReactNode }) {
  const close = useDropdownClose()
  return (
    <Text {...navItem} role="menuitem" tabIndex={0} onClick={close}>
      {children}
    </Text>
  )
}

/** Closes the menu and opens a dialog in the same tap (like Reschedule). */
function DialogMenuItem({ onSelect }: { onSelect: () => void }) {
  const close = useDropdownClose()
  return (
    <Text
      {...navItem}
      role="menuitem"
      tabIndex={0}
      onClick={() => {
        close()
        onSelect()
      }}
    >
      Reschedule
    </Text>
  )
}

function MenuThatOpensDialog() {
  const [dialogOpen, setDialogOpen] = useState(false)
  return (
    <>
      <Dropdown
        contentLabel="Task options"
        mobilePlacement="bottom"
        trigger={
          <Button size="sm" variant="secondary">
            More
          </Button>
        }
      >
        <Stack gap={0} p={1}>
          <DialogMenuItem onSelect={() => setDialogOpen(true)} />
        </Stack>
      </Dropdown>
      <Modal
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Propose new times"
        cancelLabel="Keep booking"
        submitLabel="Send request"
        onSubmit={() => setDialogOpen(false)}
      >
        <Text fontSize="sm">Offer one or two times.</Text>
      </Modal>
    </>
  )
}

/** A row that holds its own dialog inside the menu, as Report does. */
function RowWithItsOwnDialog() {
  const close = useDropdownClose()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant="ghost"
        onClick={() => {
          close()
          setOpen(true)
        }}
      >
        Report task
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Report this task"
        cancelLabel="Not now"
        submitLabel="Send report"
        onSubmit={() => setOpen(false)}
      >
        <Input aria-label="What is wrong" />
      </Modal>
    </>
  )
}

/** The media query behind `lg`, which decides between a popover and a drawer. */
const LG_QUERY = /min-width:\s*(64r?em|1024px)/

/** Story-only: a tablet that is on its side (`lg`), and turns when it is told. */
const tablet = {
  turn: (_wide: boolean) => {},
  onItsSide: () => {
    const real = window.matchMedia
    const lists: MediaQueryList[] = []
    let wide = true
    window.matchMedia = (query) => {
      if (!LG_QUERY.test(query)) return real.call(window, query)
      const list = Object.assign(new EventTarget(), { media: query })
      Object.defineProperty(list, 'matches', { get: () => wide })
      lists.push(list as MediaQueryList)
      return list as MediaQueryList
    }
    tablet.turn = (next) => {
      wide = next
      for (const list of lists) {
        const { media } = list
        const matches = next
        list.dispatchEvent(
          new MediaQueryListEvent('change', { media, matches }),
        )
      }
    }
    return () => {
      window.matchMedia = real
    }
  },
}

/**
 * `Dropdown` is a discriminated union (click vs `hoverExpand`), so stories drive
 * it through `render` rather than top-level `args`; `argTypes` document the
 * shared controls.
 */
const meta = {
  title: 'UI/Dropdown',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'SDL popover. Click to open by default (click-outside + Escape + return focus); pass `hoverExpand` for nav-style hover/focus menus. Below `lg` (phone + tablet) the panel is `@ui` Drawer (`mobilePlacement`: start / end / bottom) unless the menu is already inside a Drawer. Surfaces use `bg.surface` + `border.default` + elevation, and animate transform/opacity only (reduced-motion safe).',
      },
    },
  },
  argTypes: {
    align: {
      control: 'inline-radio',
      options: ['start', 'center', 'end'],
      description: 'Horizontal alignment of the panel relative to the trigger.',
    },
    hoverExpand: {
      control: 'boolean',
      description: 'Open on hover/focus instead of click (nav menus).',
    },
    defaultOpen: {
      control: 'boolean',
      description: 'Render the panel open initially.',
    },
    contentLabel: {
      control: 'text',
      description: 'Accessible label for the popover region.',
    },
    mobilePlacement: {
      control: 'inline-radio',
      options: ['start', 'end', 'bottom'],
      description:
        'Drawer edge on viewports below `lg` (ignored when nested in a Drawer).',
    },
  },
} satisfies Meta

export default meta

type Story = StoryObj<typeof meta>

/** Default click-triggered menu with JSX slot items that self-close. */
export const Default: Story = {
  render: () => (
    <Box display="flex" justifyContent="flex-end" py={6}>
      <Dropdown
        contentLabel="Account menu"
        align="end"
        trigger={
          <Button size="sm" variant="secondary">
            Open menu
          </Button>
        }
      >
        <Stack gap={0} p={1}>
          <DropdownMenuItem>Profile</DropdownMenuItem>
          <DropdownMenuItem>Settings</DropdownMenuItem>
          <DropdownMenuItem>Sign out</DropdownMenuItem>
        </Stack>
      </Dropdown>
    </Box>
  ),
}

/** Open menu: opened by a click in `play`, since `defaultOpen` closes itself on desktop. */
export const OpenState: Story = {
  render: () => (
    <Box display="flex" justifyContent="flex-end" py={6} minH="180px">
      <Dropdown
        contentLabel="Account menu"
        align="end"
        defaultOpen
        trigger={
          <Button size="sm" variant="secondary">
            Open menu
          </Button>
        }
      >
        <Stack gap={0} p={1}>
          <DropdownMenuItem>Profile</DropdownMenuItem>
          <DropdownMenuItem>Settings</DropdownMenuItem>
          <DropdownMenuItem>Sign out</DropdownMenuItem>
        </Stack>
      </Dropdown>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', {
      name: 'Open menu',
    })
    // `defaultOpen` starts in the phone presentation and closes itself once the
    // desktop breakpoint resolves (Dropdown.tsx), so open it for real.
    if (trigger.getAttribute('aria-expanded') !== 'true') {
      await userEvent.click(trigger)
    }
    const profile = await within(canvasElement.ownerDocument.body).findByRole(
      'menuitem',
      { name: 'Profile' },
    )
    // The menu fades in: it is seen once it has started.
    await waitFor(() => expect(profile).toBeVisible())
    // A dropdown panel is 16px, and `e3` carries its own 1px ring, so it has
    // no border of its own.
    const panel = canvasElement.ownerDocument.getElementById(
      trigger.getAttribute('aria-controls') ?? '',
    )
    if (!panel) throw new Error('No menu panel')
    const style = getComputedStyle(panel)
    await expect(style.borderTopLeftRadius).toBe('16px')
    await expect(style.borderTopWidth).toBe('0px')
    await expect(style.boxShadow).toContain('0px 0px 0px 1px')
  },
}

/** Disabled trigger: the menu cannot be opened. */
export const DisabledTrigger: Story = {
  render: () => (
    <Box display="flex" justifyContent="flex-end" py={6}>
      <Dropdown
        contentLabel="Account menu"
        align="end"
        trigger={
          <Button size="sm" variant="secondary" disabled>
            Open menu
          </Button>
        }
      >
        <Stack gap={0} p={1}>
          <DropdownMenuItem>Profile</DropdownMenuItem>
          <DropdownMenuItem>Sign out</DropdownMenuItem>
        </Stack>
      </Dropdown>
    </Box>
  ),
}

/** All three panel alignments side by side. */
export const Alignments: Story = {
  render: () => (
    <HStack gap={12} align="flex-start" py={6} minH="200px">
      {(['start', 'center', 'end'] as const).map((align) => (
        <Stack key={align} gap={2} align="center">
          <Text fontSize="xs" color="text.muted">
            align="{align}"
          </Text>
          <Dropdown
            align={align}
            defaultOpen
            contentLabel={`${align} menu`}
            trigger={
              <Button size="sm" variant="secondary">
                {align}
              </Button>
            }
          >
            <Stack gap={0} p={1}>
              <DropdownMenuItem>First</DropdownMenuItem>
              <DropdownMenuItem>Second</DropdownMenuItem>
            </Stack>
          </Dropdown>
        </Stack>
      ))}
    </HStack>
  ),
}

/** Hover/focus nav menu (`hoverExpand`). Hover or tab to the label to open. */
export const HoverDefault: Story = {
  render: () => (
    <HStack gap={10} align="flex-start" py={4} minH="160px">
      <Dropdown
        hoverExpand
        contentLabel="Browse tasks"
        trigger={
          <Link
            href="#"
            display="inline-flex"
            alignItems="center"
            gap={1}
            fontWeight={600}
            color="text.default"
            onClick={(e) => e.preventDefault()}
          >
            Browse tasks
            <ChevronDown />
          </Link>
        }
      >
        <Stack gap={0}>
          <Link {...linkItem} href="#" onClick={(e) => e.preventDefault()}>
            Map view
          </Link>
          <Link {...linkItem} href="#" onClick={(e) => e.preventDefault()}>
            List view
          </Link>
        </Stack>
      </Dropdown>
      <Text fontSize="sm" color="text.muted">
        Hover the label to open the menu.
      </Text>
    </HStack>
  ),
}

/** Hover menu aligned to the end (right) edge of the trigger. */
export const HoverAlignEnd: Story = {
  render: () => (
    <HStack w="full" justify="flex-end" py={4} minH="160px">
      <Dropdown
        hoverExpand
        align="end"
        contentLabel="Account"
        trigger={
          <Link
            href="#"
            display="inline-flex"
            alignItems="center"
            gap={1}
            fontWeight={600}
            color="text.default"
            onClick={(e) => e.preventDefault()}
          >
            Account
            <ChevronDown />
          </Link>
        }
      >
        <Stack gap={0}>
          <Link {...linkItem} href="#" onClick={(e) => e.preventDefault()}>
            Profile
          </Link>
          <Link {...linkItem} href="#" onClick={(e) => e.preventDefault()}>
            Sign out
          </Link>
        </Stack>
      </Dropdown>
    </HStack>
  ),
}

/** Overview: click and hover modes plus every alignment in one frame. */
export const AllVariants: Story = {
  render: () => (
    <Stack gap={10} py={6}>
      <Stack gap={3}>
        <Text fontSize="sm" fontWeight={500} color="text.default">
          Click mode
        </Text>
        <HStack gap={12} align="flex-start" minH="180px">
          {(['start', 'center', 'end'] as const).map((align) => (
            <Dropdown
              key={align}
              align={align}
              defaultOpen
              contentLabel={`${align} menu`}
              trigger={
                <Button size="sm" variant="secondary">
                  {align}
                </Button>
              }
            >
              <Stack gap={0} p={1}>
                <DropdownMenuItem>Profile</DropdownMenuItem>
                <DropdownMenuItem>Settings</DropdownMenuItem>
              </Stack>
            </Dropdown>
          ))}
        </HStack>
      </Stack>

      <Stack gap={3}>
        <Text fontSize="sm" fontWeight={500} color="text.default">
          Hover mode
        </Text>
        <HStack gap={12} align="flex-start" minH="160px">
          <Dropdown
            hoverExpand
            contentLabel="Browse tasks"
            trigger={
              <Link
                href="#"
                display="inline-flex"
                alignItems="center"
                gap={1}
                fontWeight={600}
                color="text.default"
                onClick={(e) => e.preventDefault()}
              >
                Browse tasks
                <ChevronDown />
              </Link>
            }
          >
            <Stack gap={0}>
              <Link {...linkItem} href="#" onClick={(e) => e.preventDefault()}>
                Map view
              </Link>
              <Link {...linkItem} href="#" onClick={(e) => e.preventDefault()}>
                List view
              </Link>
            </Stack>
          </Dropdown>
        </HStack>
      </Stack>
    </Stack>
  ),
}

/** Below `lg`, the click menu opens as a bottom `@ui` Drawer. */
export const MobileDrawer: Story = {
  parameters: {
    layout: 'fullscreen',
    viewport: { defaultViewport: 'mobile1' },
    docs: {
      description: {
        story:
          'On small viewports the menu is a bottom Drawer. Resize to `lg+` to see the desktop popover again.',
      },
    },
  },
  render: () => (
    <Box display="flex" justifyContent="flex-end" p={4}>
      <Dropdown
        contentLabel="Task options"
        mobilePlacement="bottom"
        defaultOpen
        trigger={
          <Button size="sm" variant="secondary">
            More
          </Button>
        }
      >
        <Stack gap={0} p={1}>
          <DropdownMenuItem>Share task</DropdownMenuItem>
          <DropdownMenuItem>Report</DropdownMenuItem>
        </Stack>
      </Dropdown>
    </Box>
  ),
}

/**
 * Phones: an item that opens a dialog keeps the menu under it until the
 * dialog closes. Closing the drawer first would dismiss the dialog with it.
 */
export const MobileItemOpensDialog: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Box display="flex" justifyContent="flex-end" p={4}>
      <MenuThatOpensDialog />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'More' }),
    )
    const item = await page.findByRole('menuitem', { name: 'Reschedule' })
    // The phone menu is a drawer (the case that used to drop the dialog).
    await expect(item.closest('[role="dialog"]')).not.toBeNull()
    // The drawer hides the page behind it one frame after opening. Tapping
    // before that (throttled frames in parallel runs) lets the late hide cover
    // the dialog too, so wait for it like a person would.
    await waitFor(() =>
      expect(canvasElement.closest('[aria-hidden="true"]')).not.toBeNull(),
    )
    await userEvent.click(item)
    // Past the drawer's exit animation, the dialog is still open.
    await new Promise((resolve) => setTimeout(resolve, 700))
    await expect(
      page.getByRole('dialog', { name: 'Propose new times' }),
    ).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Keep booking' }))
    // Then the menu closes too (after both exit animations).
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull(), {
      timeout: 3000,
    })
  },
}

/** Real product composition: `AccountMenu` on `Dropdown` with the auth store seeded. */
export const AccountMenuOpen: Story = {
  parameters: {
    layout: 'fullscreen',
    viewport: { defaultViewport: 'desktop' },
  },
  decorators: [
    (Story) => {
      useUserStore.setState({
        user: {
          id: accountMenuMe.id,
          email: accountMenuMe.email,
          createdAt: accountMenuMe.createdAt,
        },
        me: accountMenuMe,
      })
      return <Story />
    },
  ],
  render: () => (
    <Box display="flex" justifyContent="flex-end" p={6}>
      <AccountMenu initialOpen />
    </Box>
  ),
}

/**
 * Menu rows as the product's menus build them: ghost buttons, 44 tall, with
 * their own 16 of side padding. Nothing else around them, so what the panel
 * adds is all that is measured.
 */
function PlainRows() {
  const close = useDropdownClose()
  return (
    <>
      {['Share task', 'Edit task', 'Cancel task'].map((label) => (
        <Button
          key={label}
          variant="ghost"
          justifyContent="flex-start"
          w="full"
          onClick={close}
        >
          {label}
        </Button>
      ))}
    </>
  )
}

/**
 * The panel's padding (FE-481 menus, Foundations-Form-Spacing): 8 on every
 * side, so the rows sit 8 inside the panel's edge (was 4). Rows stay rows: 44
 * tall and touching, with no field gap between them.
 */
export const PanelPadding: Story = {
  ...desktop1280,
  parameters: { ...desktop1280.parameters, layout: 'fullscreen' },
  render: () => (
    <Box display="flex" justifyContent="flex-end" p={6}>
      <Dropdown
        contentLabel="Task options"
        trigger={
          <Button size="sm" variant="secondary">
            More
          </Button>
        }
      >
        <PlainRows />
      </Dropdown>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const panel = await openPopover(
      await canvas.findByRole('button', { name: 'More' }),
    )
    await expectPanelPadding(panel)
    await expectRowsAreRows(within(panel).getAllByRole('button'), 0)
  },
}

/** The hover panel (nav menus) has the same 8 on every side, where it had 8 above and below and 4 at the sides. */
export const HoverPanelPadding: Story = {
  ...desktop1280,
  parameters: { ...desktop1280.parameters, layout: 'fullscreen' },
  render: () => (
    <Box display="flex" justifyContent="flex-start" p={6}>
      <Dropdown
        hoverExpand
        contentLabel="Explore"
        trigger={<Link href="/pricing">Explore</Link>}
      >
        <PlainRows />
      </Dropdown>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = await canvas.findByRole('link', { name: 'Explore' })
    const panel = await openPopover(trigger, { hover: true })
    await expectPanelPadding(panel)
    await expectRowsAreRows(within(panel).getAllByRole('button'), 0)
  },
}

/** A panel sized to its rows (`max-content`, as the card and report menus are) keeps the same 8. */
export const PanelPaddingFitsRows: Story = {
  ...desktop1280,
  parameters: { ...desktop1280.parameters, layout: 'fullscreen' },
  render: () => (
    <Box display="flex" justifyContent="flex-end" p={6}>
      <Dropdown
        contentLabel="Task options"
        width="max-content"
        trigger={
          <Button size="sm" variant="secondary">
            More
          </Button>
        }
      >
        <PlainRows />
      </Dropdown>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const panel = await openPopover(
      await canvas.findByRole('button', { name: 'More' }),
    )
    await expectPanelPadding(panel)
  },
}

/**
 * On a phone the menu is a sheet: the first row is 24 under the title (the
 * header-to-body step), and the rows are the same rows as the popover's.
 */
export const MobileDrawerSpacing: Story = {
  ...phone390,
  parameters: { ...phone390.parameters, layout: 'fullscreen' },
  render: () => (
    <Box display="flex" justifyContent="flex-end" p={4}>
      <Dropdown
        contentLabel="Task options"
        mobilePlacement="bottom"
        defaultOpen
        trigger={
          <Button size="sm" variant="secondary">
            More
          </Button>
        }
      >
        <PlainRows />
      </Dropdown>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, title } = await openDrawer(canvasElement, 'Task options')
    const rows = within(dialog).getAllByRole('button', {
      name: /Share task|Edit task|Cancel task/,
    })
    await expectFirstRowUnderTitle(title, rows[0] as Element)
    await expectRowsAreRows(rows, 0)
    // The row's own 16 of padding puts its label inside the title's left edge.
    await expect(textLeft(rows[0] as Element)).toBeGreaterThan(
      title.getBoundingClientRect().left,
    )
  },
}

/** The menu drops in and fades; a centred panel stays centred while it does. */
export const Entrance: Story = {
  ...desktop1280,
  render: () => (
    <Box display="flex" justifyContent="center" py={6} minH="180px">
      <Dropdown
        align="center"
        contentLabel="Task options"
        trigger={
          <Button size="sm" variant="secondary">
            More
          </Button>
        }
      >
        <PlainRows />
      </Dropdown>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'More' })
    await userEvent.click(trigger)
    const panel = panelOf(trigger)
    const [entrance] = panel.getAnimations()
    if (!entrance) throw new Error('No entrance animation')
    entrance.pause()
    entrance.currentTime = 0
    await expect(getComputedStyle(panel).opacity).toBe('0')
    const at = panel.getBoundingClientRect()
    const from = trigger.getBoundingClientRect()
    await expect(
      Math.abs(at.left + at.width / 2 - (from.left + from.width / 2)),
    ).toBeLessThan(4)
    entrance.finish()
  },
}

/** Desktop: the dialog a row opens hands focus back to the menu's button. */
export const ItemOpensDialog: Story = {
  ...desktop1280,
  render: () => (
    <Box display="flex" justifyContent="flex-end" py={6} minH="180px">
      <MenuThatOpensDialog />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const trigger = within(canvasElement).getByRole('button', { name: 'More' })
    await userEvent.click(trigger)
    await userEvent.click(
      await page.findByRole('menuitem', { name: 'Reschedule' }),
    )
    await waitFor(() =>
      expect(
        page.getByRole('dialog', { name: 'Propose new times' }),
      ).toBeVisible(),
    )
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(trigger).toHaveFocus())
  },
}

/**
 * Desktop: a row that owns its dialog (Report). The menu closes, the dialog
 * stays, and once it has gone so has the menu, with focus on its button.
 */
export const ItemOwnsDialog: Story = {
  ...desktop1280,
  render: () => (
    <Box display="flex" justifyContent="flex-end" py={6} minH="180px">
      <Dropdown
        contentLabel="Task options"
        trigger={
          <Button size="sm" variant="secondary">
            More
          </Button>
        }
      >
        <RowWithItsOwnDialog />
      </Dropdown>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const trigger = within(canvasElement).getByRole('button', { name: 'More' })
    await userEvent.click(trigger)
    const panel = panelOf(trigger)
    await userEvent.click(
      await page.findByRole('button', { name: 'Report task' }),
    )
    // Past the menu's exit, the dialog is still there and the menu is not seen.
    await new Promise((resolve) => setTimeout(resolve, 600))
    await expect(
      page.getByRole('dialog', { name: 'Report this task' }),
    ).toBeVisible()
    await expect(panel).not.toBeVisible()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(panel.isConnected).toBe(false))
    await expect(trigger).toHaveFocus()
  },
}

/**
 * A tablet turned while a row's form is open: the form stays, with what was
 * typed in it. Once it has gone, the menu opens in the form that fits.
 */
export const TurnedWithAFormOpen: Story = {
  ...desktop1280,
  beforeEach: tablet.onItsSide,
  render: () => (
    <Box display="flex" justifyContent="flex-end" py={6} minH="180px">
      <Dropdown
        contentLabel="Task options"
        trigger={
          <Button size="sm" variant="secondary">
            More
          </Button>
        }
      >
        <RowWithItsOwnDialog />
      </Dropdown>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const trigger = within(canvasElement).getByRole('button', { name: 'More' })
    const menuSheet = () => page.queryByRole('dialog', { name: 'Task options' })

    const typeThenTurn = async (wide: boolean) => {
      await userEvent.click(trigger)
      const row = await page.findByRole('button', { name: 'Report task' })
      // The menu is in the form that fits the way the tablet is held now.
      await expect(menuSheet() !== null).toBe(wide)
      if (wide) {
        await waitFor(() =>
          expect(canvasElement.closest('[aria-hidden="true"]')).not.toBeNull(),
        )
      }
      await userEvent.click(row)
      const field = await page.findByRole('textbox', { name: 'What is wrong' })
      await userEvent.type(field, 'Asked for cash')
      tablet.turn(wide)
      await new Promise((resolve) => setTimeout(resolve, 400))
      await expect(field).toBeVisible()
      await expect(field).toHaveValue('Asked for cash')
      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(page.queryByRole('dialog')).toBeNull(), {
        timeout: 3000,
      })
      await waitFor(() => expect(trigger).toHaveFocus())
      // Past the time the menu waits for the form to leave.
      await new Promise((resolve) => setTimeout(resolve, 300))
    }

    await typeThenTurn(false)
    await typeThenTurn(true)
    await userEvent.click(trigger)
    await page.findByRole('button', { name: 'Report task' })
    await expect(menuSheet()).toBeNull()
  },
}

/** A tablet turned while the menu is open: it goes, and is not drawn again as the other form. */
export const TurnedWhileOpen: Story = {
  ...desktop1280,
  beforeEach: tablet.onItsSide,
  render: () => (
    <Box display="flex" justifyContent="flex-end" py={6} minH="180px">
      <MenuThatOpensDialog />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const trigger = within(canvasElement).getByRole('button', { name: 'More' })
    await userEvent.click(trigger)
    await page.findByRole('menuitem', { name: 'Reschedule' })
    tablet.turn(false)
    await waitFor(() =>
      expect(trigger).toHaveAttribute('aria-expanded', 'false'),
    )
    await expect(
      page.queryByRole('menuitem', { name: 'Reschedule', hidden: true }),
    ).toBeNull()
    await expect(page.queryByRole('dialog', { hidden: true })).toBeNull()
  },
}

/** Opened again on its way out, the menu comes back from where it had got to. */
export const OpenedAgainWhileLeaving: Story = {
  ...desktop1280,
  render: () => (
    <Box display="flex" justifyContent="flex-end" py={6} minH="180px">
      <MenuThatOpensDialog />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'More' })
    await userEvent.click(trigger)
    const panel = panelOf(trigger)
    await settled(panel)
    const opacity = () => Number(getComputedStyle(panel).opacity)

    trigger.click()
    await waitFor(() => expect(panel.getAnimations()).not.toHaveLength(0))
    for (const leaving of panel.getAnimations()) {
      leaving.pause()
      leaving.currentTime = 100
    }
    const reached = opacity()
    await expect(reached).toBeLessThan(1)

    trigger.click()
    await waitFor(() =>
      expect(trigger).toHaveAttribute('aria-expanded', 'true'),
    )
    // No entrance, which starts from nothing.
    await expect(opacity()).toBeGreaterThanOrEqual(reached)
    await expect(
      panel.getAnimations().some((a) => a instanceof CSSAnimation),
    ).toBe(false)
    await settled(panel)
    await expect(opacity()).toBe(1)
    await expect(panel.isConnected).toBe(true)
  },
}
