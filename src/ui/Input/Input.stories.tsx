import { Box, Stack } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { LuEye, LuLock, LuMail, LuSearch } from 'react-icons/lu'
import { expect, userEvent, within } from 'storybook/test'

import { FormField } from '../FormField'
import { IconButton } from '../IconButton/IconButton'
import { Input } from './Input'

const searchIcon = (
  <Box as="span" aria-hidden display="inline-flex">
    <LuSearch size={18} strokeWidth={2} />
  </Box>
)

const mailIcon = (
  <Box as="span" aria-hidden display="inline-flex">
    <LuMail size={18} strokeWidth={2} />
  </Box>
)

const lockIcon = (
  <Box as="span" aria-hidden display="inline-flex">
    <LuLock size={18} strokeWidth={2} />
  </Box>
)

/**
 * SDL text field: an underline field (FE-672, the Log in look). No box: the
 * native control sits over a 1px rule, and focus thickens the rule in
 * `border.focus` (`formControlUnderlineShell._focusWithin`). The search pill
 * (`pill`) is the one boxed field. The shell is 48px tall inside a
 * `FormField` (the form control height) and 44px on its own, so both meet the
 * touch target. Pair with `FormField` for a persistent `<label>`, helper/error
 * text, and `aria-describedby` wiring -- never rely on the placeholder as the
 * label.
 */
const meta = {
  title: 'UI/Input',
  component: Input,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    placeholder: { control: 'text' },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    type: {
      control: 'inline-radio',
      options: ['text', 'email', 'password', 'search', 'tel'],
    },
    startElement: { control: false, table: { disable: true } },
    endElement: { control: false, table: { disable: true } },
    rootProps: { control: false, table: { disable: true } },
  },
  args: {
    placeholder: 'Search tasks near you...',
    type: 'text',
    disabled: false,
    required: false,
    readOnly: false,
  },
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

/** Playground: drive placeholder, type and state from Controls. */
export const Playground: Story = {}

/** Default: standalone field with a placeholder. */
export const Default: Story = {
  args: { placeholder: 'e.g. Assemble flat-pack wardrobe' },
}

/** With start element: a leading icon, flush with the rule's left end. */
export const WithStartElement: Story = {
  args: { placeholder: 'Search tasks near you...' },
  render: (args) => <Input {...args} startElement={searchIcon} />,
}

/** Disabled: the shell dims to `bg.subtle` and the text mutes to `text.subtle`. */
export const Disabled: Story = {
  args: { placeholder: 'Filter by keyword', disabled: true },
}

/** Read only: selectable but not editable. */
export const ReadOnly: Story = {
  args: { defaultValue: 'you@example.com', readOnly: true },
}

/** With value: a filled field. */
export const WithValue: Story = {
  args: { defaultValue: 'Assemble flat-pack wardrobe' },
}

/** With end element: trailing control inside the shell, here a show-password toggle. */
export const WithEndElement: Story = {
  args: { type: 'password', defaultValue: 'not-a-real-password' },
  render: (args) => (
    <Input
      {...args}
      startElement={lockIcon}
      endElement={
        <IconButton aria-label="Show password" variant="ghost" size="xs">
          <LuEye size={18} aria-hidden />
        </IconButton>
      }
    />
  ),
}

/** Password: typed characters are masked. */
export const Password: Story = {
  args: { type: 'password', defaultValue: 'not-a-real-password' },
}

/** Long value: the text stays on one line and scrolls inside the field. */
export const LongValue: Story = {
  args: {
    defaultValue:
      'Assemble the flat-pack wardrobe, fit the shelves and hang both doors in the spare bedroom',
  },
  render: (args) => (
    <Box maxW="320px">
      <Input {...args} />
    </Box>
  ),
}

/** Disabled with value: a locked, filled field with muted text. */
export const DisabledWithValue: Story = {
  args: { defaultValue: 'you@example.com', disabled: true },
}

/** Focus: Tab into the field (or click it) to see the rule thicken in `border.focus`. */
export const Focus: Story = {
  args: { placeholder: 'Tab here to see the focus state' },
}

/** With label: inside `FormField`, a real `<label>` plus helper text tied by `aria-describedby`. */
export const WithLabel: Story = {
  render: (args) => (
    <FormField label="Email address" helperText="We'll never share this.">
      <Input
        {...args}
        type="email"
        placeholder="you@example.com"
        startElement={mailIcon}
      />
    </FormField>
  ),
}

/** Error: via `FormField`, a danger border plus a message tied by `aria-describedby`. */
export const ErrorState: Story = {
  name: 'Error',
  render: (args) => (
    <FormField
      label="Password"
      errorText="Password must be at least 8 characters."
    >
      <Input
        {...args}
        type="password"
        placeholder="Enter a password"
        startElement={lockIcon}
      />
    </FormField>
  ),
}

/**
 * Shape: a field has no box, only a 1px `border.strong` rule under the text
 * (FE-672); a search field (`pill`) is a bordered white pill.
 */
export const Shape: Story = {
  render: () => (
    <Stack gap={3} maxW="320px">
      <Input aria-label="Name" placeholder="Name" />
      <Input pill aria-label="Search" placeholder="Search" />
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = canvas.getByLabelText('Name').parentElement
    const search = canvas.getByLabelText('Search').parentElement
    if (!field || !search) throw new Error('No field shell')
    const style = getComputedStyle(field)
    await expect(style.borderBottomWidth).toBe('1px')
    await expect(style.borderBottomColor).toBe('rgb(212, 212, 216)')
    await expect(style.borderTopWidth).toBe('0px')
    await expect(style.borderLeftWidth).toBe('0px')
    await expect(style.borderRightWidth).toBe('0px')
    await expect(style.borderBottomLeftRadius).toBe('0px')
    await expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    const pill = getComputedStyle(search)
    await expect(pill.borderTopLeftRadius).toBe('9999px')
    await expect(pill.borderTopWidth).toBe('1px')
    await expect(pill.borderTopColor).toBe('rgb(212, 212, 216)')
    await expect(pill.backgroundColor).toBe('rgb(255, 255, 255)')
  },
}

/**
 * Placeholder only (Log in and Sign up, FE-668): the `FormField` keeps the
 * `<label>` and hides it from view (`labelHidden`), so the placeholder names
 * the field on screen and the label names it for assistive technology. Every
 * other form shows its labels. The slots are flush with the rule's ends, the
 * field is still 48 in a `FormField`, and focus thickens the rule in the
 * focus colour.
 */
export const PlaceholderOnly: Story = {
  render: () => (
    <Stack gap={5} maxW="320px">
      <FormField label="Email" labelHidden>
        <Input type="email" placeholder="Email" startElement={mailIcon} />
      </FormField>
      <FormField label="Password" labelHidden errorText="Password is required.">
        <Input type="password" placeholder="Password" startElement={lockIcon} />
      </FormField>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByLabelText('Email')
    const shell = input.parentElement as HTMLElement
    const style = getComputedStyle(shell)
    await expect(style.borderBottomWidth).toBe('1px')
    await expect(style.borderTopWidth).toBe('0px')
    await expect(style.borderLeftWidth).toBe('0px')
    await expect(style.borderRightWidth).toBe('0px')
    await expect(style.borderTopLeftRadius).toBe('0px')
    await expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await expect(shell.getBoundingClientRect().height).toBe(48)
    // The label is in the page for assistive technology, not drawn.
    const label = canvas.getByText('Email', { selector: 'label' })
    await expect(getComputedStyle(label).position).toBe('absolute')
    // The whole shell is still the target: the input fills it top to bottom.
    await expect(input.getBoundingClientRect().height).toBe(47)
  },
}

/** Overview: the field across its key states. */
export const AllVariants: Story = {
  render: () => (
    <Stack gap={4} maxW="420px">
      <FormField label="Default">
        <Input
          placeholder="Search tasks near you..."
          startElement={searchIcon}
        />
      </FormField>
      <FormField label="With value">
        <Input defaultValue="Assemble flat-pack wardrobe" />
      </FormField>
      <FormField label="Disabled" disabled>
        <Input placeholder="Filter by keyword" />
      </FormField>
      <FormField label="Read only">
        <Input defaultValue="you@example.com" readOnly />
      </FormField>
      <FormField label="With error" errorText="This field is required.">
        <Input placeholder="Enter a value" />
      </FormField>
    </Stack>
  ),
}

/**
 * The whole shell is the target (FE-481): the strip above and below the text and
 * the padding at either end are the input's, not dead space around it. A press
 * 2px inside any edge of a 48px field (the rounded corners aside) lands on the
 * input and puts the caret in it. The text is where it has always been: 17 from the border (21 for a pill).
 */
export const WholeShellIsTheTarget: Story = {
  render: () => (
    <Stack gap={4} maxW="420px">
      <FormField label="Name">
        <Input defaultValue="Sam" />
      </FormField>
      <FormField label="Search">
        <Input pill defaultValue="Sam" startElement={searchIcon} />
      </FormField>
      <FormField label="Password">
        <Input
          type="password"
          defaultValue="secret"
          endElement={
            <IconButton aria-label="Show password" variant="ghost" size="sm">
              <LuEye />
            </IconButton>
          }
        />
      </FormField>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const at = (x: number, y: number) =>
      canvasElement.ownerDocument.elementFromPoint(x, y)

    // No slots: every edge, 2px inside the shell, is the input.
    const name = canvas.getByLabelText('Name')
    const shell = name.parentElement as HTMLElement
    const box = shell.getBoundingClientRect()
    await expect(box.height).toBe(48)
    const mid = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    for (const [x, y] of [
      [box.left + 2, mid.y],
      [box.right - 2, mid.y],
      [mid.x, box.top + 2],
      [mid.x, box.bottom - 2],
    ] as const) {
      await expect(at(x, y)).toBe(name)
    }
    // The input fills the shell down to the 1px rule, and its text is flush
    // with the rule's ends (an underline field has no padding, FE-672).
    const input = name.getBoundingClientRect()
    await expect(input.height).toBe(47)
    await expect(input.left - box.left).toBe(0)
    await expect(input.right).toBe(box.right)
    await expect(Number.parseFloat(getComputedStyle(name).paddingLeft)).toBe(0)
    await expect(Number.parseFloat(getComputedStyle(name).paddingRight)).toBe(0)

    // A pill keeps its 16 and 4: the text sits 21 from the border.
    const search = canvas.getByLabelText('Search')
    await expect(Number.parseFloat(getComputedStyle(search).paddingLeft)).toBe(
      4,
    )
    await expect(
      search.getBoundingClientRect().left -
        (search.parentElement as HTMLElement).getBoundingClientRect().left,
    ).toBeGreaterThan(30)

    // A slot is outside the target; the input still fills the rest of the height.
    const password = canvas.getByLabelText('Password')
    const pwShell = (
      password.parentElement as HTMLElement
    ).getBoundingClientRect()
    const pw = password.getBoundingClientRect()
    await expect(pw.height).toBe(47)
    await expect(
      Number.parseFloat(getComputedStyle(password).paddingLeft),
    ).toBe(0)
    await expect(
      Number.parseFloat(getComputedStyle(password).paddingRight),
    ).toBe(4)
    await expect(at(pwShell.left + 2, pwShell.top + 2)).toBe(password)
    const show = canvas.getByRole('button', { name: 'Show password' })
    await expect(show.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      pw.right,
    )

    // A press in the padding puts the caret in the field.
    await userEvent.click(name)
    await expect(name).toHaveFocus()
  },
}
