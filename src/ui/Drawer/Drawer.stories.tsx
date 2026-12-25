import { Box, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { ComponentProps } from 'react'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { KEYBOARD_OPEN_ATTR, KEYBOARD_VAR } from '@/theme/safeArea'
import { formSpace } from '@/theme/styles'

import { Button } from '../Button'
import { gapBelow, gapBeside } from '../FormField/formGap.testing'
import { viewportAt } from '../PageContainer/pageLines.testing'
import { controlsUnderBar } from '../focusClearance.testing'
import { Drawer, type DrawerPlacement, type DrawerSize } from './Drawer'
import { DrawerBar } from './DrawerBar'
import { expectBar, expectNoLines } from './drawerSpacing.testing'

/**
 * SDL Drawer (Foundations). A scrim-backed sheet that tracks the finger 1:1,
 * dismisses on drag, and settles with a critically damped spring (a slight
 * bounce only when the release is a flick). Grabbing mid-open or mid-close
 * retargets that spring. Escape, the scrim and the buttons close it on a 200ms
 * tween. `prefers-reduced-motion` fades it open and closed where it is.
 * Chakra's `DrawerRoot` provides the focus trap, ESC-to-close, and click-scrim
 * close. Bottom placement shows a drag handle. Renders under light + dark via
 * the global theme toolbar (do not hardcode a mode).
 */
const meta = {
  title: 'UI/Drawer',
  component: Drawer,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
  argTypes: {
    placement: {
      control: 'inline-radio',
      options: ['start', 'end', 'top', 'bottom'],
      description: 'Edge the panel slides in from.',
    },
    size: {
      control: 'select',
      options: ['xs', 'sm', 'md', 'lg', 'xl', 'full'],
      description: 'Panel size along its placement axis.',
    },
    title: { control: 'text' },
    description: { control: 'text' },
    primaryActionLabel: {
      control: 'text',
      description: 'When set, renders a full-width footer action that closes.',
    },
    secondaryActionLabel: {
      control: 'text',
      description:
        'A second footer button left of the primary one (Clear, Reset); it closes too.',
    },
    open: { table: { disable: true } },
    onOpenChange: { table: { disable: true } },
    onPrimaryAction: { table: { disable: true } },
    onSecondaryAction: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  args: {
    title: 'Filters',
    description: 'Refine results by category and budget.',
    placement: 'start',
    size: 'md',
    primaryActionLabel: 'Apply',
  },
} satisfies Meta<typeof Drawer>

export default meta

type Story = StoryObj<typeof meta>

function BodyCopy() {
  return (
    <Text fontSize="sm" color="text.muted">
      Drawer body content goes here.
    </Text>
  )
}

/** Enough rows to overflow the drawer body and make it scroll. */
function LongBody() {
  return (
    <Stack gap={4}>
      {Array.from({ length: 24 }, (_, i) => `row-${i + 1}`).map((rowKey, i) => (
        <Text key={rowKey} fontSize="sm" color="text.default">
          Row {i + 1}: scrollable drawer body content.
        </Text>
      ))}
    </Stack>
  )
}

/** Reusable trigger + controlled-open wrapper so each story is self-contained. */
function DrawerDemo({
  label = 'Open drawer',
  children = <BodyCopy />,
  initialOpen = false,
  ...args
}: Partial<ComponentProps<typeof Drawer>> & {
  label?: string
  /** Render the drawer already open (the trigger stays behind the scrim). */
  initialOpen?: boolean
}) {
  const [open, setOpen] = useState(initialOpen)
  return (
    <Box p={6}>
      <Button type="button" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Drawer title="Filters" {...args} open={open} onOpenChange={setOpen}>
        {children}
      </Drawer>
    </Box>
  )
}

/** Required props for stories whose `DrawerDemo` supplies open state and body. */
const controlled = {
  open: false,
  onOpenChange: () => {},
  children: null,
} as const

/** The dialog of an open story, once it is on screen without any interaction. */
async function findOpenDialog(canvasElement: HTMLElement, name: string) {
  const page = within(canvasElement.ownerDocument.body)
  const dialog = await page.findByRole('dialog', { name })
  await expect(dialog).toBeVisible()
  return dialog
}

/** Play for open stories: the dialog is on screen without any interaction. */
async function expectOpen(canvasElement: HTMLElement, name: string) {
  const dialog = await findOpenDialog(canvasElement, name)
  // `e4` carries its own 1px ring, so the sheet has no border of its own.
  const style = getComputedStyle(dialog)
  await expect(style.borderTopWidth).toBe('0px')
  await expect(style.boxShadow).toContain('0px 0px 0px 1px')
}

const middle = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}

/**
 * Where things sit in an open drawer, to half a pixel: the close button is
 * centred on the title, a bottom sheet's handle is over the middle of the
 * panel, and the body starts on the title's left edge.
 */
function expectAligned(dialog: HTMLElement, { handle = false } = {}) {
  const title = within(dialog).getByRole('heading')
  const close = within(dialog).getByRole('button', { name: 'Close' })
  expect(Math.abs(middle(close).y - middle(title).y)).toBeLessThanOrEqual(0.5)
  if (handle) {
    const grip = dialog.querySelector('[data-sheet-handle]')
    if (!grip) throw new Error('No handle on the sheet')
    expect(Math.abs(middle(grip).x - middle(dialog).x)).toBeLessThanOrEqual(0.5)
  }
  const body = within(dialog).getByText('Drawer body content goes here.')
  expect(
    Math.abs(
      body.getBoundingClientRect().left - title.getBoundingClientRect().left,
    ),
  ).toBeLessThanOrEqual(0.5)
}

/**
 * The title block of an open drawer (FE-481 form spacing): the description is 8
 * under the title text, the first block is 24 under the description (or under
 * the title when there is none), and nothing draws a line between them.
 */
async function expectTitleBlock(
  dialog: HTMLElement,
  { description }: { description?: string } = {},
) {
  const title = within(dialog).getByRole('heading')
  const first = within(dialog).getByText('Drawer body content goes here.')
  if (description) {
    const text = within(dialog).getByText(description)
    await expect(gapBelow(title, text)).toBe(formSpace.titleToSubtitle)
    await expect(gapBelow(text, first)).toBe(formSpace.headerToBody)
    await expect(dialog).toHaveAccessibleDescription(description)
  } else {
    await expect(gapBelow(title, first)).toBe(formSpace.headerToBody)
  }
  const header = dialog.querySelector('.chakra-drawer__header') as HTMLElement
  await expect(getComputedStyle(header).borderBottomWidth).toBe('0px')
  const footer = dialog.querySelector('.chakra-drawer__footer')
  if (footer) {
    await expect(getComputedStyle(footer).borderTopWidth).toBe('0px')
  }
}

/** Default: closed with a trigger; opens from the start edge with a footer action. */
export const Default: Story = {
  args: { open: false, onOpenChange: () => {}, children: null },
  render: (args) => <DrawerDemo {...args} />,
}

/** Title only: no description and no footer action, the minimal drawer. */
export const TitleOnly: Story = {
  args: { open: false, onOpenChange: () => {}, children: null },
  render: (args) => (
    <DrawerDemo
      {...args}
      description={undefined}
      primaryActionLabel={undefined}
    />
  ),
}

/** Footer primary action present; closes the drawer on click. */
export const WithFooterAction: Story = {
  args: { open: false, onOpenChange: () => {}, children: null },
  render: (args) => <DrawerDemo {...args} primaryActionLabel="Apply filters" />,
}

/** Long content scrolls inside the body while header + footer stay pinned. */
export const ScrollingBody: Story = {
  args: { open: false, onOpenChange: () => {}, children: null },
  render: (args) => (
    <DrawerDemo {...args} label="Open long drawer">
      <LongBody />
    </DrawerDemo>
  ),
}

// Open stories are left off the autodocs page: an open drawer would cover it.
/** Open, start edge: side panel with description and footer action. */
export const OpenStart: Story = {
  tags: ['!autodocs'],
  args: controlled,
  render: (args) => <DrawerDemo {...args} initialOpen />,
  play: ({ canvasElement }) => expectOpen(canvasElement, 'Filters'),
}

/** Open, end edge: trailing side panel, as used for profile editing. */
export const OpenEnd: Story = {
  tags: ['!autodocs'],
  args: {
    ...controlled,
    placement: 'end',
    title: 'Edit profile',
    description: 'Changes show on your public profile.',
    primaryActionLabel: 'Save',
  },
  render: (args) => (
    <DrawerDemo {...args} initialOpen>
      <BodyCopy />
    </DrawerDemo>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await findOpenDialog(canvasElement, 'Edit profile')
    expectAligned(dialog)
    await expectTitleBlock(dialog, {
      description: 'Changes show on your public profile.',
    })
  },
}

/** Open, top edge: sheet that drops down and is as tall as its content. */
export const OpenTop: Story = {
  tags: ['!autodocs'],
  args: { ...controlled, placement: 'top', title: 'Announcement' },
  render: (args) => <DrawerDemo {...args} initialOpen />,
  play: ({ canvasElement }) => expectOpen(canvasElement, 'Announcement'),
}

/** Open, bottom edge: sheet with a drag handle, as tall as its content. */
export const OpenBottom: Story = {
  tags: ['!autodocs'],
  args: { ...controlled, placement: 'bottom' },
  render: (args) => <DrawerDemo {...args} initialOpen />,
  play: ({ canvasElement }) => expectOpen(canvasElement, 'Filters'),
}

/** Open, bottom edge with `size="full"`: the sheet fills the viewport height. */
export const OpenBottomFull: Story = {
  tags: ['!autodocs'],
  args: { ...controlled, placement: 'bottom', size: 'full' },
  render: (args) => <DrawerDemo {...args} initialOpen />,
  play: ({ canvasElement }) => expectOpen(canvasElement, 'Filters'),
}

/** Open, phone: bottom sheet at phone width, as used by search and filters. The handle is over the middle and the close button is level with the title. */
export const OpenBottomPhone: Story = {
  tags: ['!autodocs'],
  args: { ...controlled, placement: 'bottom' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  render: (args) => (
    <DrawerDemo {...args} initialOpen>
      <BodyCopy />
    </DrawerDemo>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    expectAligned(dialog, { handle: true })
    await expectTitleBlock(dialog, {
      description: 'Refine results by category and budget.',
    })
    // The title sits where a 44px row had it: 12 under the handle, then 8.
    const grip = dialog.querySelector('[data-sheet-handle]') as HTMLElement
    await expect(gapBelow(grip, within(dialog).getByRole('heading'))).toBe(20)
  },
}

/** Open, a call site widens the panel (as the profile editor does): the body keeps the title's left edge and the same right gutter. */
export const OpenWidePanel: Story = {
  tags: ['!autodocs'],
  args: {
    ...controlled,
    placement: 'end',
    title: 'Edit profile',
    contentProps: { w: 'min(640px, 100vw)', maxW: '640px' },
  },
  render: (args) => (
    <DrawerDemo {...args} initialOpen>
      <Button type="button" variant="secondary" w="full">
        Full width
      </Button>
    </DrawerDemo>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await findOpenDialog(canvasElement, 'Edit profile')
    const title = within(dialog).getByRole('heading').getBoundingClientRect()
    const field = within(dialog)
      .getByRole('button', { name: 'Full width' })
      .getBoundingClientRect()
    const panel = dialog.getBoundingClientRect()
    expect(Math.abs(field.left - title.left)).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs(panel.right - field.right - (title.left - panel.left)),
    ).toBeLessThanOrEqual(0.5)
  },
}

/** Open, phone: side panel fills the screen width, as in the account and site menus. */
export const OpenEndPhone: Story = {
  tags: ['!autodocs'],
  args: {
    ...controlled,
    placement: 'end',
    title: 'Menu',
    primaryActionLabel: 'Log out',
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  render: (args) => (
    <DrawerDemo {...args} description={undefined} initialOpen />
  ),
  play: ({ canvasElement }) => expectOpen(canvasElement, 'Menu'),
}

/** Open, title only: header and body, no description and no footer action. */
export const OpenTitleOnly: Story = {
  tags: ['!autodocs'],
  args: { ...controlled, title: 'Quick view' },
  render: (args) => (
    <DrawerDemo
      {...args}
      description={undefined}
      primaryActionLabel={undefined}
      initialOpen
    >
      <BodyCopy />
    </DrawerDemo>
  ),
  play: async ({ canvasElement }) => {
    await expectOpen(canvasElement, 'Quick view')
    await expectTitleBlock(await findOpenDialog(canvasElement, 'Quick view'))
  },
}

/**
 * Open, a bar with two buttons (the filter drawers: Clear and Apply): the
 * secondary is left of the primary, 12 apart, the primary takes the rest of the
 * row, the last row is 20 above both, and no line is drawn above the bar. Each
 * button runs its callback and closes the drawer.
 */
export const OpenSecondaryAction: Story = {
  tags: ['!autodocs'],
  args: {
    ...controlled,
    placement: 'bottom',
    primaryActionLabel: 'Apply',
    secondaryActionLabel: 'Clear',
    onPrimaryAction: fn(),
    onSecondaryAction: fn(),
  },
  render: (args) => (
    <DrawerDemo {...args} description={undefined} initialOpen>
      <BodyCopy />
    </DrawerDemo>
  ),
  play: async ({ canvasElement, args }) => {
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    const clear = within(dialog).getByRole('button', { name: 'Clear' })
    const apply = within(dialog).getByRole('button', { name: 'Apply' })
    // Clear is on the left and keeps its own width; Apply fills the rest.
    await expect(clear.getBoundingClientRect().left).toBeLessThan(
      apply.getBoundingClientRect().left,
    )
    await expectBar(
      within(dialog).getByText('Drawer body content goes here.'),
      [clear, apply],
    )
    await expect(apply.getBoundingClientRect().width).toBeGreaterThan(
      clear.getBoundingClientRect().width,
    )
    await expectNoLines(dialog)

    await userEvent.click(clear)
    await expect(args.onSecondaryAction).toHaveBeenCalledTimes(1)
    await expect(args.onPrimaryAction).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(
        within(canvasElement.ownerDocument.body).queryByRole('dialog', {
          name: 'Filters',
        }),
      ).toBeNull(),
    )
  },
}

/**
 * Open, long content: the body scrolls while header and footer stay pinned.
 * Scrolled to the end, the last row is 20 above the button, and the bar has no
 * line above it.
 */
export const OpenScrollingBody: Story = {
  tags: ['!autodocs'],
  args: controlled,
  render: (args) => (
    <DrawerDemo {...args} initialOpen>
      <LongBody />
    </DrawerDemo>
  ),
  play: async ({ canvasElement }) => {
    await expectOpen(canvasElement, 'Filters')
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    const body = dialog.querySelector('.chakra-drawer__body') as HTMLElement
    const apply = within(dialog).getByRole('button', { name: 'Apply' })
    await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)

    // Offsets inside the panel, which can still be settling into place.
    const title = within(dialog).getByRole('heading')
    const inPanel = (element: Element) =>
      element.getBoundingClientRect().top - dialog.getBoundingClientRect().top
    const titleTop = inPanel(title)
    const applyTop = inPanel(apply)
    body.scrollTop = body.scrollHeight
    await waitFor(() =>
      expect(body.scrollTop + body.clientHeight).toBeGreaterThanOrEqual(
        body.scrollHeight - 1,
      ),
    )
    // Header and bar did not move.
    await expect(inPanel(title)).toBe(titleTop)
    await expect(inPanel(apply)).toBe(applyTop)
    // A scroll position is a whole number and the layout is not, so the end
    // of the scroll can sit up to half a pixel off.
    const rows = within(body).getAllByText(/^Row \d+:/)
    await expect(gapBelow(rows[rows.length - 1] as Element, apply)).toBeCloseTo(
      formSpace.bodyToAction,
      0,
    )
    const footer = dialog.querySelector('.chakra-drawer__footer') as HTMLElement
    await expect(getComputedStyle(footer).borderTopWidth).toBe('0px')
  },
}

/**
 * A phone held sideways, the browser's bars showing (844 by 340): there is no
 * room to keep the title and the button pinned, so they scroll with the body.
 */
export const OpenShortWindowScrollsAsOne: Story = {
  tags: ['!autodocs'],
  ...viewportAt(844, 340),
  args: controlled,
  render: OpenScrollingBody.render,
  play: async ({ canvasElement }) => {
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    const scroller = dialog.firstElementChild as HTMLElement
    const body = dialog.querySelector('.chakra-drawer__body') as HTMLElement
    const apply = within(dialog).getByRole('button', { name: 'Apply' })
    await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
    await expect(body.scrollHeight).toBe(body.clientHeight)
    await expect(apply.getBoundingClientRect().top).toBeGreaterThan(
      dialog.getBoundingClientRect().bottom,
    )
    scroller.scrollTop = scroller.scrollHeight
    await waitFor(() =>
      expect(apply.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        dialog.getBoundingClientRect().bottom,
      ),
    )
  },
}

/** An iPhone's keyboard covers the foot of the page: the drawer ends at the keyboard, its button in view. */
export const OpenAboveKeyboard: Story = {
  tags: ['!autodocs'],
  ...viewportAt(390, 844),
  args: controlled,
  render: OpenScrollingBody.render,
  beforeEach: () => {
    const { style } = document.documentElement
    style.setProperty(KEYBOARD_VAR, '336px')
    return () => style.removeProperty(KEYBOARD_VAR)
  },
  play: async ({ canvasElement }) => {
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    await expect(Math.round(dialog.getBoundingClientRect().bottom)).toBe(
      844 - 336,
    )
    const apply = within(dialog).getByRole('button', { name: 'Apply' })
    await expect(Math.round(apply.getBoundingClientRect().bottom)).toBe(
      844 - 336 - 16,
    )
  },
}

/**
 * Open, the body ends in a bar of its own (`endsInBar` and `DrawerBar`: a form's
 * Cancel and Save). The body adds no padding under the bar, so the bar is
 * pinned 16 above the bottom edge and the buttons do not move between the top
 * of the scroll and the end; scrolled to the end, the last row is 20 above them.
 * No line is drawn above the bar.
 */
export const OpenEndsInBar: Story = {
  tags: ['!autodocs'],
  args: { ...controlled, placement: 'end', endsInBar: true },
  render: (args) => (
    <DrawerDemo {...args} primaryActionLabel={undefined} initialOpen>
      <Stack gap="form.fieldGap">
        {Array.from({ length: 24 }, (_, i) => `row-${i + 1}`).map(
          (rowKey, i) => (
            <Text key={rowKey} fontSize="sm" color="text.default">
              Row {i + 1}: scrollable drawer body content.
            </Text>
          ),
        )}
        <DrawerBar>
          <Button variant="ghost" size="form">
            Cancel
          </Button>
          <Button size="form">Save</Button>
        </DrawerBar>
      </Stack>
    </DrawerDemo>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    const body = dialog.querySelector('.chakra-drawer__body') as HTMLElement
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    const save = within(dialog).getByRole('button', { name: 'Save' })
    await expect(getComputedStyle(body).paddingBottom).toBe('0px')
    await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)
    // Pinned: 16 above the bottom edge of the panel, whatever the scroll.
    const bottomGap = () =>
      dialog.getBoundingClientRect().bottom -
      save.getBoundingClientRect().bottom
    await expect(Math.abs(bottomGap() - 16)).toBeLessThanOrEqual(0.5)
    const pinned = save.getBoundingClientRect().top
    body.scrollTop = body.scrollHeight
    await waitFor(() =>
      expect(body.scrollTop + body.clientHeight).toBeGreaterThanOrEqual(
        body.scrollHeight - 1,
      ),
    )
    // A scroll position is a whole number and the layout is not: up to half a pixel.
    await expect(
      Math.abs(save.getBoundingClientRect().top - pinned),
    ).toBeLessThanOrEqual(0.5)
    await expect(Math.abs(bottomGap() - 16)).toBeLessThanOrEqual(0.5)
    const rows = within(body).getAllByText(/^Row \d+:/)
    const last = rows[rows.length - 1] as Element
    for (const button of [cancel, save]) {
      await expect(
        Math.abs(gapBelow(last, button) - formSpace.bodyToAction),
      ).toBeLessThanOrEqual(0.5)
      await expect(button.getBoundingClientRect().height).toBe(
        formSpace.controlHeight,
      )
    }
    await expect(
      Math.abs(gapBeside(cancel, save) - formSpace.inlineGap),
    ).toBeLessThanOrEqual(0.5)
    await expectNoLines(dialog)
  },
}

/**
 * An iPhone on its side with the keyboard open: 180 of the screen is left, and
 * the window keeps its height. The title and a form's Cancel and Save scroll
 * with the fields, which would have 34 between them otherwise.
 */
export const OpenSidewaysAboveKeyboard: Story = {
  tags: ['!autodocs'],
  ...viewportAt(844, 390),
  args: OpenEndsInBar.args,
  render: OpenEndsInBar.render,
  beforeEach: () => {
    const root = document.documentElement
    root.style.setProperty(KEYBOARD_VAR, '210px')
    root.setAttribute(KEYBOARD_OPEN_ATTR, 'tight')
    return () => {
      root.style.removeProperty(KEYBOARD_VAR)
      root.removeAttribute(KEYBOARD_OPEN_ATTR)
    }
  },
  play: async ({ canvasElement }) => {
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    await expect(Math.round(dialog.getBoundingClientRect().height)).toBe(180)
    const scroller = dialog.firstElementChild as HTMLElement
    const body = dialog.querySelector('.chakra-drawer__body') as HTMLElement
    const save = within(dialog).getByRole('button', { name: 'Save' })
    await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
    await expect(body.scrollHeight).toBe(body.clientHeight)
    await expect(save.getBoundingClientRect().top).toBeGreaterThan(
      dialog.getBoundingClientRect().bottom,
    )
    scroller.scrollTop = scroller.scrollHeight
    await waitFor(() =>
      expect(save.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        dialog.getBoundingClientRect().bottom,
      ),
    )
  },
}

/**
 * Open, a long form ends in a pinned `DrawerBar`: keyboard focus on a field or a
 * chip stops above the bar, not behind it (WCAG 2.4.11). The body's
 * `scroll-padding-bottom` is the bar and the 20 the last field keeps from it.
 */
export const OpenFocusClearsBar: Story = {
  tags: ['!autodocs'],
  args: { ...controlled, placement: 'end', endsInBar: true },
  render: (args) => (
    <DrawerDemo {...args} primaryActionLabel={undefined} initialOpen>
      <Stack gap="form.fieldGap">
        {Array.from({ length: 30 }, (_, i) => `Field ${i + 1}`).map((label) => (
          <label key={label}>
            {label}
            <input aria-label={label} />
          </label>
        ))}
        <Stack direction="row" gap={2} flexWrap="wrap">
          {['Add Gas Safe', 'Add NICEIC', 'Add City & Guilds'].map((chip) => (
            <button key={chip} type="button">
              {chip}
            </button>
          ))}
        </Stack>
        <DrawerBar>
          <Button variant="ghost" size="form">
            Cancel
          </Button>
          <Button size="form">Save</Button>
        </DrawerBar>
      </Stack>
    </DrawerDemo>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    const body = dialog.querySelector('.chakra-drawer__body') as HTMLElement
    await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)
    // The body keeps the bar (64) and the 20 above it clear of what has focus.
    await expect(getComputedStyle(body).scrollPaddingBottom).toBe('84px')
    const bar = dialog.querySelector('[data-drawer-bar]') as HTMLElement
    await expect(await controlsUnderBar(bar)).toEqual([])
    // Pressing Save from the top does not scroll the body: the padding is off
    // while focus is in the bar, whose buttons sit inside it.
    body.scrollTop = 0
    await userEvent.click(within(bar).getByRole('button', { name: 'Save' }))
    await expect(body.scrollTop).toBe(0)
  },
}

/** What the sheet and its scrim look like on each of the next 12 frames. */
async function watchSheet(page: Document) {
  const seen: { scrim: number; panel: number; top: number }[] = []
  for (let frame = 0; frame < 30 && seen.length < 12; frame++) {
    await new Promise(requestAnimationFrame)
    const panel = page.querySelector('[role="dialog"]')
    const scrim = page.querySelector('.chakra-drawer__backdrop')
    if (!panel || !scrim) continue
    seen.push({
      scrim: Number(getComputedStyle(scrim).opacity),
      panel: Number(getComputedStyle(panel).opacity),
      top: Math.round(panel.getBoundingClientRect().top),
    })
  }
  return seen
}

/**
 * A close with no drag is quick, and the sheet opens the second time as it did
 * the first: the scrim only ever gets darker on the way in.
 */
export const ClosesQuicklyAndOpensAgain: Story = {
  args: { open: false, onOpenChange: () => {}, children: null },
  render: (args) => <DrawerDemo {...args} placement="bottom" />,
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument
    const opener = within(canvasElement).getByRole('button', {
      name: 'Open drawer',
    })
    await userEvent.click(opener)
    await findOpenDialog(canvasElement, 'Filters')
    await waitFor(() => {
      const scrim = page.querySelector('.chakra-drawer__backdrop') as Element
      expect(getComputedStyle(scrim).opacity).toBe('1')
    })
    await userEvent.keyboard('{Escape}')
    // The tween is 200ms; a settle like the entrance's would take 500.
    await waitFor(
      () => expect(page.querySelector('[role="dialog"]')).toBeNull(),
      { timeout: 400, interval: 20 },
    )
    opener.click()
    const scrim = (await watchSheet(page)).map((frame) => frame.scrim)
    await expect(scrim[0]).toBeLessThan(0.5)
    await expect(scrim).toEqual([...scrim].sort((a, b) => a - b))
  },
}

/** The page behind the button has a sheet that is open as it arrives. */
function ArrivingPage(args: Partial<ComponentProps<typeof Drawer>>) {
  const [here, setHere] = useState(false)
  return here ? (
    <DrawerDemo {...args} initialOpen />
  ) : (
    <Button type="button" onClick={() => setHere(true)}>
      Go back
    </Button>
  )
}

/**
 * `openOnArrival`: the sheet of a page gone back to stands there from the first
 * frame. Closed and opened again, it moves in like any other.
 */
export const StandsThereOnArrival: Story = {
  args: controlled,
  render: () => <ArrivingPage placement="bottom" openOnArrival />,
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument
    const canvas = within(canvasElement)
    canvas.getByRole('button', { name: 'Go back' }).click()
    const arriving = await watchSheet(page)
    const rest = arriving[arriving.length - 1].top
    await expect(
      arriving.filter((f) => f.top !== rest || f.scrim < 1 || f.panel < 1),
    ).toEqual([])

    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(page.querySelector('[role="dialog"]')).toBeNull(),
    )
    canvas.getByRole('button', { name: 'Open drawer' }).click()
    await expect((await watchSheet(page))[0].top).toBeGreaterThan(rest)
  },
}

/** Reduced motion: the sheet and its scrim fade in and out, and nothing moves. */
export const ReducedMotionFades: Story = {
  tags: ['!autodocs'],
  args: controlled,
  render: (args) => <DrawerDemo {...args} placement="bottom" />,
  beforeEach: () => {
    const real = window.matchMedia
    window.matchMedia = (query) => {
      const list = real.call(window, query)
      return query === '(prefers-reduced-motion: reduce)'
        ? Object.defineProperty(list, 'matches', { value: true })
        : list
    }
    return () => {
      window.matchMedia = real
    }
  },
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument
    within(canvasElement).getByRole('button', { name: 'Open drawer' }).click()
    const opening = await watchSheet(page)
    const dialog = await findOpenDialog(canvasElement, 'Filters')
    await waitFor(() => expect(getComputedStyle(dialog).opacity).toBe('1'))
    const rest = Math.round(dialog.getBoundingClientRect().top)
    await userEvent.keyboard('{Escape}')
    const leaving = await watchSheet(page)
    for (const frames of [opening, leaving]) {
      await expect(frames.filter((f) => f.top !== rest)).toEqual([])
      await expect(frames.some((f) => f.panel > 0 && f.panel < 1)).toBe(true)
    }
  },
}

/** Every placement, each with its own trigger. */
export const Placements: Story = {
  args: { open: false, onOpenChange: () => {}, children: null },
  render: () => {
    const placements: DrawerPlacement[] = ['start', 'end', 'top', 'bottom']
    return (
      <Box p={6}>
        <SimpleGrid columns={{ base: 2, md: 4 }} gap={3}>
          {placements.map((placement) => (
            <DrawerDemo
              key={placement}
              label={placement}
              placement={placement}
              title={`Placement: ${placement}`}
              description={`Slides in from "${placement}".`}
            />
          ))}
        </SimpleGrid>
      </Box>
    )
  },
}

/** Every size option at the end edge (the panel is capped at `lg`, so widths match). */
export const Sizes: Story = {
  args: { open: false, onOpenChange: () => {}, children: null },
  render: () => {
    const sizes: DrawerSize[] = ['xs', 'sm', 'md', 'lg', 'xl', 'full']
    return (
      <Box p={6}>
        <SimpleGrid columns={{ base: 3, md: 6 }} gap={3}>
          {sizes.map((size) => (
            <DrawerDemo
              key={size}
              label={size}
              size={size}
              placement="end"
              title={`Size: ${size}`}
              description={`Panel size "${size}".`}
            />
          ))}
        </SimpleGrid>
      </Box>
    )
  },
}

/** Overview: representative drawers covering the key configurations. */
export const AllVariants: Story = {
  args: { open: false, onOpenChange: () => {}, children: null },
  render: () => (
    <Box p={6}>
      <SimpleGrid columns={{ base: 1, md: 2 }} gap={3} maxW="2xl">
        <DrawerDemo
          label="Default (start, md)"
          title="Filters"
          description="Refine results by category and budget."
          primaryActionLabel="Apply"
        />
        <DrawerDemo
          label="Title only"
          title="Quick view"
          description={undefined}
          primaryActionLabel={undefined}
        />
        <DrawerDemo
          label="Bottom sheet (full)"
          placement="bottom"
          size="full"
          title="Filters"
          primaryActionLabel="Apply filters"
        />
        <DrawerDemo
          label="End, large"
          placement="end"
          size="lg"
          title="Details"
          description="Full record on the trailing edge."
          primaryActionLabel="Save"
        />
      </SimpleGrid>
    </Box>
  ),
}
