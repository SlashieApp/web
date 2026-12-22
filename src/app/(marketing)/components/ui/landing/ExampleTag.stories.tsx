import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import messages from '@/app/(marketing)/i11n.json'

import { ExampleTag } from './ExampleTag'
import { expectExampleTag } from './exampleTag.testing'

const meta = {
  title: 'Marketing/Landing/ExampleTag',
  component: ExampleTag,
  parameters: { layout: 'padded' },
  args: { children: messages.en.landing.phone.exampleTag, deviceTop: '0px' },
  // A plain device, drawn from `deviceTop` down in the box the demo has.
  render: (args) => (
    <Box data-demo="" position="relative" w="240px" h="160px" mt={4}>
      <Box
        data-device=""
        position="absolute"
        top={args.deviceTop}
        insetX={0}
        bottom={0}
        borderTopRadius="24px"
        bg="bg.inverted"
      />
      <ExampleTag {...args} />
    </Box>
  ),
  play: async ({ canvasElement, args }) => {
    const demo = canvasElement.querySelector<HTMLElement>('[data-demo]')
    const device = demo?.querySelector('[data-device]')
    if (!demo || !device) throw new Error('The demo is missing')
    await expectExampleTag(demo, device, args.children)
  },
} satisfies Meta<typeof ExampleTag>

export default meta
type Story = StoryObj<typeof meta>

/** On a phone: the device fills its box, so the tag sits on the box's own edge. */
export const Default: Story = {}

/** The Chinese page's tag. */
export const TraditionalChinese: Story = {
  args: { children: messages.zh_hk.landing.phone.exampleTag },
}

/** On the hero's window: the device starts lower in its box, and the tag stands higher on its edge. */
export const DeviceLowerInItsBox: Story = {
  args: { deviceTop: '25%', rise: 15 },
}
