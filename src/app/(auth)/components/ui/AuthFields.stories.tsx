import { Stack } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'

import { formSpace, minHitArea } from '@/theme/styles'
import { gapBelow, heightOf } from '@/ui/FormField/formGap.testing'
import { FormField, FormStack } from '@ui'

import {
  AuthCheckbox,
  EmailInput,
  NameInput,
  PasswordInput,
} from './AuthFields'

/** The fields every auth form uses: email, password with show / hide, checkbox. */
const meta = {
  title: 'Auth/Parts/AuthFields',
  parameters: { layout: 'padded' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** Email with its icon. */
export const Email: Story = {
  render: () => (
    <FormField label="Email">
      <EmailInput />
    </FormField>
  ),
}

/**
 * Log in and Sign up (FE-668): underline fields with a leading icon and no
 * drawn label. The placeholder names the field on screen and the label names
 * it for assistive technology; the field is still 48 tall, with a rule under
 * it and no box.
 */
export const Underline: Story = {
  render: () => (
    <FormStack>
      <FormField label="Full name" labelHidden>
        <NameInput variant="underline" placeholder="Full name" />
      </FormField>
      <FormField label="Email" labelHidden>
        <EmailInput variant="underline" placeholder="Email" />
      </FormField>
      <FormField label="Password" labelHidden>
        <PasswordInput variant="underline" placeholder="Password" />
      </FormField>
    </FormStack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const name of ['Full name', 'Email', 'Password']) {
      const input = canvas.getByLabelText(name)
      await expect(input).toHaveAttribute('placeholder', name)
      const shell = input.parentElement as HTMLElement
      await expect(heightOf(shell)).toBe(formSpace.controlHeight)
      const style = getComputedStyle(shell)
      await expect(style.borderBottomWidth).toBe('1px')
      await expect(style.borderTopWidth).toBe('0px')
      // The icon starts at the field's left edge.
      const icon = shell.querySelector('svg') as SVGElement
      await expect(icon.getBoundingClientRect().left).toBe(
        shell.getBoundingClientRect().left,
      )
    }
    // The eye still shows and hides the password, flush with the right edge.
    const password = canvas.getByLabelText('Password')
    const eye = canvas.getByRole('button', { name: 'Show password' })
    await expect(eye.getBoundingClientRect().right).toBe(
      (password.parentElement as HTMLElement).getBoundingClientRect().right,
    )
    await userEvent.click(eye)
    await expect(password).toHaveAttribute('type', 'text')
  },
}

/** Password: the eye button shows and hides it. */
export const Password: Story = {
  render: () => (
    <FormField label="Password">
      <PasswordInput defaultValue="correct-horse" />
    </FormField>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = canvas.getByLabelText('Password')
    expect(field).toHaveAttribute('type', 'password')
    await userEvent.click(canvas.getByRole('button', { name: 'Show password' }))
    expect(field).toHaveAttribute('type', 'text')
    await canvas.findByRole('button', { name: 'Hide password' })
  },
}

/** New password: the rule as a hint, and the error under it. */
export const NewPasswordWithError: Story = {
  render: () => (
    <FormField
      label="Password"
      helperText="At least 8 characters."
      errorText="Use at least 8 characters."
    >
      <PasswordInput defaultValue="short" />
    </FormField>
  ),
}

function CheckboxDemo({
  errorText,
  label = 'I confirm I am 18 or over.',
}: {
  errorText?: string
  label?: string
}) {
  const [checked, setChecked] = useState(false)
  return (
    <AuthCheckbox
      name="isOver18"
      checked={checked}
      onCheckedChange={setChecked}
      label={label}
      errorText={errorText}
    />
  )
}

/** Checkbox: the label toggles it too. */
export const Checkbox: Story = {
  render: () => (
    <Stack>
      <CheckboxDemo />
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByText('I confirm I am 18 or over.'))
    expect(canvas.getByRole('checkbox')).toBeChecked()
  },
}

/** Checkbox with its error (a required consent left unticked). */
export const CheckboxError: Story = {
  render: () => (
    <CheckboxDemo errorText="You must confirm you are 18 or over to use Slashie." />
  ),
}

/**
 * The error is announced and tied to the box: a screen reader user who submits
 * without ticking hears it (`role="alert"`), the box is invalid, and the error
 * is its description. Without an error, none of that is on the box.
 */
export const CheckboxErrorIsAnnounced: Story = {
  render: () => (
    <Stack gap={6}>
      <CheckboxDemo errorText="You must confirm you are 18 or over." />
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const box = canvas.getByRole('checkbox')
    const alert = canvas.getByRole('alert')
    await expect(alert).toHaveTextContent(
      'You must confirm you are 18 or over.',
    )
    await expect(box).toBeInvalid()
    await expect(box).toHaveAttribute('aria-describedby', alert.id)
    await expect(box).toHaveAccessibleDescription(
      'You must confirm you are 18 or over.',
    )
  },
}

/** Ticked, the error is gone and so are the invalid mark and the description. */
export const CheckboxNoErrorIsPlain: Story = {
  render: () => (
    <Stack gap={6}>
      <CheckboxDemo />
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const box = canvas.getByRole('checkbox')
    await expect(canvas.queryByRole('alert')).toBeNull()
    await expect(box).not.toBeInvalid()
    await expect(box).not.toHaveAttribute('aria-describedby')
  },
}

/**
 * A checkbox is a field group (FE-481): one 20px line between two fields, 20
 * above and below it, its error 4 under it. The row is 44 tall to tap and
 * adds no space.
 */
export const CheckboxFieldGroup: Story = {
  render: () => (
    <FormStack maxW="360px">
      <FormField label="Email">
        <EmailInput />
      </FormField>
      <CheckboxDemo errorText="You must confirm you are 18 or over." />
      <FormField label="Password">
        <PasswordInput />
      </FormField>
    </FormStack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const root = canvas.getByRole('checkbox').closest('label') as HTMLElement
    const control = root.querySelector('[data-part="control"]') as HTMLElement
    const row = canvas.getByText('I confirm I am 18 or over.')
      .parentElement as HTMLElement
    const error = canvas.getByText('You must confirm you are 18 or over.')
    const email = canvas.getByText('Email', { selector: 'label' })
      .parentElement as HTMLElement
    const password = canvas.getByText('Password', { selector: 'label' })
      .parentElement as HTMLElement
    const emailShell = (email.querySelector('input') as HTMLElement)
      .parentElement as HTMLElement

    await expect(heightOf(control)).toBe(20)
    await expect(gapBelow(emailShell, control)).toBe(formSpace.fieldGap)
    await expect(gapBelow(control, error)).toBe(formSpace.controlToHelper)
    await expect(gapBelow(error, password)).toBe(formSpace.fieldGap)
    await expect(heightOf(row)).toBe(minHitArea)
  },
}

const LONG_LABEL =
  'Send me Slashie news and tips (optional). You can turn this off any time in Account settings.'

/**
 * A long label wraps: the box stays level with the first line, the row is the
 * lines (20 each), and the gaps around it are still the field gap. The tap
 * target is at least 44 and adds no space.
 */
export const CheckboxWrappedLabel: Story = {
  render: () => (
    <FormStack maxW="260px">
      <FormField label="Email">
        <EmailInput />
      </FormField>
      <CheckboxDemo label={LONG_LABEL} errorText="Tick this to go on." />
      <FormField label="Password">
        <PasswordInput />
      </FormField>
    </FormStack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const root = canvas.getByRole('checkbox').closest('label') as HTMLElement
    const control = root.querySelector('[data-part="control"]') as HTMLElement
    const label = canvas.getByText(LONG_LABEL)
    const row = label.parentElement as HTMLElement
    const error = canvas.getByText('Tick this to go on.')
    const emailShell = (
      canvas.getByText('Email', { selector: 'label' })
        .parentElement as HTMLElement
    ).querySelector('input')?.parentElement as HTMLElement
    const password = canvas.getByText('Password', { selector: 'label' })
      .parentElement as HTMLElement

    const lines = Math.round(heightOf(label) / 20)
    await expect(lines).toBeGreaterThan(1)
    await expect(heightOf(label)).toBe(lines * 20)
    // The box is level with the first line.
    await expect(heightOf(control)).toBe(20)
    await expect(control.getBoundingClientRect().top).toBe(
      label.getBoundingClientRect().top,
    )
    await expect(gapBelow(emailShell, control)).toBe(formSpace.fieldGap)
    await expect(gapBelow(label, error)).toBe(formSpace.controlToHelper)
    await expect(gapBelow(error, password)).toBe(formSpace.fieldGap)
    await expect(heightOf(row)).toBeGreaterThanOrEqual(minHitArea)
  },
}
