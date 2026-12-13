import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'

import {
  expectGaps,
  expectLineUnder,
  fieldByLabel,
  labelIn,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import { formSpace } from '@/theme/styles'
import { gapBelow } from '@/ui/FormField/formGap.testing'
import {
  createTaskStoryErrors,
  withPopularCategories,
} from '../../createTaskStoryFixtures'
import {
  CreateTaskCategoriesInput,
  type CreateTaskCategoriesInputProps,
} from './CreateTaskCategoriesInput'

function ControlledCategories(
  props: Omit<CreateTaskCategoriesInputProps, 'onChange'>,
) {
  const [value, setValue] = useState(props.value)
  return (
    <CreateTaskCategoriesInput {...props} value={value} onChange={setValue} />
  )
}

const meta = {
  title: 'Create task/CreateTaskCategoriesInput',
  component: CreateTaskCategoriesInput,
  parameters: { layout: 'padded' },
  decorators: [
    withPopularCategories(),
    (Story) => (
      <Box maxW="560px">
        <Story />
      </Box>
    ),
  ],
  render: (args) => <ControlledCategories {...args} />,
  args: { value: [], onChange: () => {} },
} satisfies Meta<CreateTaskCategoriesInputProps>

export default meta
type Story = StoryObj<typeof meta>

const NINE = [
  'Plumbing',
  'Painting',
  'Tiling',
  'Carpentry',
  'Cleaning',
  'Moving',
  'Repairs',
  'Assembly',
  'Gardening',
]

/** Empty: popular categories first, then the starter list, as suggestions. */
export const Empty: Story = {}

/** Nothing popular yet: only the starter suggestions are offered. */
export const StarterSuggestionsOnly: Story = {
  decorators: [withPopularCategories([])],
}

/** Chosen suggestions stay put; a typed one sits after them, before Others. */
export const WithCategories: Story = {
  args: { value: ['Plumbing', 'Dog walking', 'Handyman'] },
}

/** A category near the 64 character limit wraps inside its chip. */
export const LongCategory: Story = {
  args: {
    value: ['Dog walking and pet sitting while the owners are away this week'],
  },
}

/** Ten chosen: further suggestions and Others cannot be added. */
export const AtCap: Story = {
  args: { value: [...NINE, 'Decorating'] },
}

/** Publish pressed with none chosen: the real required message shows. */
export const Required: Story = {
  args: { errorText: createTaskStoryErrors().categories },
}

/** A category over 64 characters is refused with a message. */
export const TooLong: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Others' }))
    await userEvent.type(
      canvas.getByRole('textbox', { name: /add a category/i }),
      `${'a'.repeat(65)}{Enter}`,
    )
    await expect(canvas.getByText(/under 64 characters/i)).toBeVisible()
  },
}

/** Pasting two when only one slot is left adds one and warns about the cap. */
export const TooMany: Story = {
  args: { value: NINE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Others' }))
    await userEvent.click(
      canvas.getByRole('textbox', { name: /add a category/i }),
    )
    await userEvent.paste('Decorating, Roofing')
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByText(/up to 10 categories/i)).toBeVisible()
  },
}

/**
 * Form spacing (FE-481): the label is 8 above the pins, the pins are 8 apart,
 * and the helper is 4 under them. The field stays hidden until Others.
 */
export const Spacing: Story = {
  args: { value: ['Plumbing', 'Dog walking'] },
  play: async ({ canvasElement }) => {
    const field = fieldByLabel(canvasElement, /Categories/)
    const label = labelIn(field)
    const control = label.nextElementSibling as HTMLElement
    const pins = within(field)
      .getAllByRole('checkbox')
      .map((box) => box.closest('label') as HTMLElement)
    await expect(gapBelow(label, pins[0] as Element)).toBe(
      formSpace.labelToControl,
    )
    await expectGaps(pins, formSpace.alternativesGap)
    await expect(
      within(canvasElement).queryByRole('textbox', { name: /add a category/i }),
    ).toBeNull()
    await expectLineUnder(control, field, /Tap a suggestion/)
  },
}
