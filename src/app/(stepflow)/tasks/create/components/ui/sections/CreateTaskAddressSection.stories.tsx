import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useForm } from 'react-hook-form'
import { expect, userEvent, within } from 'storybook/test'

import { expectGaps } from '@/app/(stepflow)/stepFlowSpacing.testing'
import { formSpace } from '@/theme/styles'
import { gapBelow, heightOf } from '@/ui/FormField/formGap.testing'
import type { CreateTaskFormFieldValues } from '../../../createTaskFormSchema'
import { withPinAddress } from '../../../helpers/exactAddress'
import {
  CreateTaskAddressSection,
  type CreateTaskAddressSectionProps,
} from './CreateTaskAddressSection'

const FILLED = {
  addressLine1: '12 Example Street',
  addressLine2: '',
  city: 'London',
  county: '',
  postcode: 'SW1A 1AA',
}

function CreateTaskAddressSectionDemo({
  address = FILLED,
  usePinAddress = true,
  ...props
}: Omit<CreateTaskAddressSectionProps, 'register' | 'onUsePinAddress'> & {
  /** The lines already typed (or restored from a draft). */
  address?: Partial<CreateTaskFormFieldValues>
  /** Offer the pin's address (edit hides it until the pin moves). */
  usePinAddress?: boolean
}) {
  const { register, getValues, setValue } = useForm<CreateTaskFormFieldValues>({
    defaultValues: address,
  })
  return (
    <CreateTaskAddressSection
      {...props}
      register={register}
      onUsePinAddress={
        usePinAddress
          ? () => {
              const next = withPinAddress(getValues(), props.pinAddress ?? '')
              setValue('addressLine1', next.addressLine1)
              setValue('addressLine2', next.addressLine2)
              setValue('city', next.city)
              setValue('county', next.county)
              setValue('postcode', next.postcode)
            }
          : undefined
      }
    />
  )
}

const PIN_ADDRESS = '12 Clarendon Road, Watford, WD17 1JJ, United Kingdom'
/** As the form will hold it, without the country. */
const USE_PIN_ADDRESS = 'Use 12 Clarendon Road, Watford, WD17 1JJ'

/**
 * The exact address: private until the poster accepts a worker. The create
 * flow's location step (titled) and the edit page's Location group both use it.
 */
const meta = {
  title: 'Create task/CreateTaskAddressSection',
  component: CreateTaskAddressSectionDemo,
  parameters: { layout: 'padded' },
  args: { pinAddress: PIN_ADDRESS, address: {} },
} satisfies Meta<typeof CreateTaskAddressSectionDemo>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Create's location step, nothing typed yet: the title and who the address is
 * shared with, the pin's address to use, then the lines.
 */
export const Empty: Story = {
  args: { titled: true },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByLabelText(/Address line 1/)
    await expect(field).toHaveValue('')
    await expect(field).toBeRequired()
    await expect(field).not.toHaveAccessibleDescription()
    await expect(
      within(canvasElement).getByRole('region', { name: 'Exact address' }),
    ).toHaveTextContent('Only shared with the worker you accept')
    await expect(
      within(canvasElement).getByRole('button', { name: USE_PIN_ADDRESS }),
    ).toBeEnabled()
  },
}

/** Edit's form: the privacy hint sits under line 1 (no step note says it there). */
export const WithPrivacyHint: Story = {
  args: { privacyHint: true, address: FILLED },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByLabelText(/Address line 1/),
    ).toHaveAccessibleDescription('Shared only with the worker you accept.')
  },
}

/** An address typed, or restored from a draft. */
export const Filled: Story = {
  args: { address: FILLED },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByLabelText(/Address line 1/)).toHaveValue(
      '12 Example Street',
    )
    await expect(canvas.getByLabelText(/^City/)).toHaveValue('London')
    await expect(canvas.getByLabelText(/Postcode/)).toHaveValue('SW1A 1AA')
  },
}

/** Continue with no first line: that field says what's missing. */
export const WithError: Story = {
  args: { addressErrors: { addressLine1: 'addressLine1Required' } },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByLabelText(/Address line 1/)
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription(
      /Add the first line of the address\./,
    )
  },
}

/** Use {address} fills the lines from the pin, only when tapped. */
export const UsePinAddress: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByLabelText(/Address line 1/)).toHaveValue('')
    await userEvent.click(canvas.getByRole('button', { name: USE_PIN_ADDRESS }))
    await expect(canvas.getByLabelText(/Address line 1/)).toHaveValue(
      '12 Clarendon Road',
    )
    await expect(canvas.getByLabelText(/^City/)).toHaveValue('Watford')
    await expect(canvas.getByLabelText(/Postcode/)).toHaveValue('WD17 1JJ')
  },
}

/** The pin's address isn't known yet: the button waits, without an address. */
export const NoPinAddressYet: Story = {
  args: { pinAddress: '' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: 'Use pin address' }),
    ).toBeDisabled()
  },
}

/** A postcode or a town: it fills the parts it has, and line 1 stays as typed. */
export const UsePinPostcode: Story = {
  args: {
    pinAddress: 'WD17 1JJ, Watford, Hertfordshire, England, United Kingdom',
    address: { ...FILLED, addressLine1: 'Flat 2' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      canvas.getByRole('button', {
        name: 'Use Watford, Hertfordshire, WD17 1JJ',
      }),
    )
    await expect(canvas.getByLabelText(/Address line 1/)).toHaveValue('Flat 2')
    await expect(canvas.getByLabelText(/^City/)).toHaveValue('Watford')
    await expect(canvas.getByLabelText(/^County/)).toHaveValue('Hertfordshire')
    await expect(canvas.getByLabelText(/Postcode/)).toHaveValue('WD17 1JJ')
  },
}

/** Edit, before the pin has moved: no button. */
export const WithoutUsePinAddress: Story = {
  args: { usePinAddress: false, address: FILLED },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('button', { name: /Use / }),
    ).toBeNull()
  },
}

/**
 * Form spacing (FE-481): the pin button and each field are 20 apart, city and
 * county share a row, and line 1's label is 8 above its field (48 tall).
 */
export const Spacing: Story = {
  args: { privacyHint: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = canvas.getByText(/Address line 1/).closest('label')
      ?.parentElement as HTMLElement
    const label = field.querySelector('label') as HTMLElement
    const shell = (field.querySelector('input') as HTMLElement)
      .parentElement as HTMLElement
    const hint = within(field).getByText(
      'Shared only with the worker you accept.',
    )
    const button = canvas.getByRole('button', { name: USE_PIN_ADDRESS })
    const column = field.parentElement as HTMLElement

    await expect(gapBelow(label, shell)).toBe(formSpace.labelToControl)
    await expect(heightOf(shell)).toBe(formSpace.controlHeight)
    await expect(gapBelow(shell, hint)).toBe(formSpace.controlToHelper)
    await expect(column.firstElementChild).toBe(button)
    // The button, line 1, line 2, the city and county row, the postcode.
    await expect(column.children).toHaveLength(5)
    await expectGaps([...column.children], formSpace.fieldGap)
    const row = column.children[3] as HTMLElement
    await expect(within(row).getByLabelText(/^City/)).toBeVisible()
    await expect(within(row).getByLabelText(/^County/)).toBeVisible()
  },
}

/** An error is 4 under line 1, and the next field still 20 under it. */
export const SpacingWithError: Story = {
  args: { addressErrors: { addressLine1: 'addressLine1Required' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = canvas.getByText(/Address line 1/).closest('label')
      ?.parentElement as HTMLElement
    const shell = (field.querySelector('input') as HTMLElement)
      .parentElement as HTMLElement
    const error = within(field).getByText('Add the first line of the address.')

    await expect(gapBelow(shell, error)).toBe(formSpace.controlToHelper)
    await expect(gapBelow(field, field.nextElementSibling as HTMLElement)).toBe(
      formSpace.fieldGap,
    )
    await expect(
      canvas.getByLabelText(/Address line 1/),
    ).toHaveAccessibleDescription(/Add the first line of the address\./)
  },
}
