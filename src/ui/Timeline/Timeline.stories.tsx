import { Box, Stack, Text } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { LuCalendar, LuMapPin, LuPencil, LuTag } from 'react-icons/lu'
import { expect, within } from 'storybook/test'

import { Badge } from '../Badge/Badge'
import { Card } from '../Card/Card'
import { DetailRow } from '../DetailRow/DetailRow'
import { IconButton } from '../IconButton'
import { Timeline, TimelineGroup } from './Timeline'

const meta = {
  title: 'UI/Timeline',
  component: Timeline,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Timeline>

export default meta
type Story = StoryObj<typeof meta>

function Groups({ withAction = false }: { withAction?: boolean }) {
  const pencil = (name: string) =>
    withAction ? (
      <IconButton
        aria-label={`Edit ${name}`}
        variant="ghost"
        size="sm"
        color="text.muted"
        my="-10px"
        mr="-14px"
      >
        <LuPencil size={16} aria-hidden />
      </IconButton>
    ) : undefined
  return (
    <Card layout="section" framed heading="Task summary" maxW="520px">
      <Timeline>
        <TimelineGroup
          heading="Location"
          headingAs="h4"
          action={pencil('location')}
        >
          <Stack gap={2} pt={1}>
            <DetailRow icon={<LuMapPin />} compact>
              Near Westminster
            </DetailRow>
          </Stack>
        </TimelineGroup>
        <TimelineGroup
          heading="Task"
          headingAs="h4"
          action={pencil('task details')}
        >
          <Stack gap={2} pt={1}>
            <DetailRow icon={<LuTag />} compact>
              <Badge variant="neutral" shape="pill">
                Handyman
              </Badge>
            </DetailRow>
            <Text fontSize="md" lineHeight="tall">
              Mount one bookshelf. Wall is plasterboard; fixings supplied.
            </Text>
          </Stack>
        </TimelineGroup>
        <TimelineGroup heading="When" headingAs="h4" action={pencil('timing')}>
          <Stack gap={2} pt={1}>
            <DetailRow icon={<LuCalendar />} compact>
              Wed 10 Jun · 14:00
            </DetailRow>
          </Stack>
        </TimelineGroup>
      </Timeline>
    </Card>
  )
}

/** Three headed groups down a left line: a dot per group, a line between dots. */
export const Playground: Story = {
  args: { children: null },
  render: () => <Groups />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The demo card's own heading is an h3, so its groups are h4 here.
    const headings = canvas.getAllByRole('heading', { level: 4 })
    await expect(headings.map((heading) => heading.textContent)).toEqual([
      'Location',
      'Task',
      'When',
    ])
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3)
    const groups = [
      ...canvasElement.querySelectorAll<HTMLElement>('[data-timeline-group]'),
    ]
    // The dot: an 8px green 400 fill, on the heading's centre line.
    const dot = groups[0]?.querySelector('[aria-hidden]') as HTMLElement
    const dotBox = dot.getBoundingClientRect()
    await expect(dotBox.width).toBe(8)
    await expect(dotBox.height).toBe(8)
    await expect(getComputedStyle(dot).backgroundColor).toBe('rgb(0, 220, 130)')
    const headingBox = headings[0]?.parentElement?.getBoundingClientRect()
    await expect(headingBox?.height).toBe(24)
    await expect(
      Math.abs(
        dotBox.top +
          dotBox.height / 2 -
          ((headingBox?.top ?? 0) + (headingBox?.height ?? 0) / 2),
      ),
    ).toBeLessThanOrEqual(0.5)
    // The line: a neutral 2px hairline, never green, and none after the last dot.
    const line = getComputedStyle(groups[0] as HTMLElement, '::before')
    await expect(line.width).toBe('2px')
    await expect(line.backgroundColor).not.toBe('rgb(0, 220, 130)')
    await expect(line.display).not.toBe('none')
    await expect(
      getComputedStyle(groups[2] as HTMLElement, '::before').display,
    ).toBe('none')
    // The line runs from this dot's centre to the next one's.
    const nextDot = (
      groups[1]?.querySelector('[aria-hidden]') as HTMLElement
    ).getBoundingClientRect()
    const groupBox = (groups[0] as HTMLElement).getBoundingClientRect()
    const lineTop = groupBox.top + Number.parseFloat(line.top)
    const lineBottom = groupBox.bottom - Number.parseFloat(line.bottom)
    await expect(Math.abs(lineTop - (dotBox.top + 4))).toBeLessThanOrEqual(0.5)
    await expect(Math.abs(lineBottom - (nextDot.top + 4))).toBeLessThanOrEqual(
      0.5,
    )
  },
}

/**
 * With an action: a pencil at each heading's right. It is 44 to tap and
 * overhangs the row, so the heading row stays 24 tall and the icon ends on
 * the card's edge.
 */
export const WithAction: Story = {
  args: { children: null },
  render: () => <Groups withAction />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const pencil = canvas.getByRole('button', { name: 'Edit location' })
    const box = pencil.getBoundingClientRect()
    await expect(box.width).toBeGreaterThanOrEqual(44)
    await expect(box.height).toBeGreaterThanOrEqual(44)
    const heading = canvas.getByRole('heading', { level: 4, name: 'Location' })
    const row = heading.parentElement as HTMLElement
    await expect(row.getBoundingClientRect().height).toBe(24)
    const icon = pencil.querySelector('svg')?.getBoundingClientRect()
    const list = canvasElement
      .querySelector('[data-timeline]')
      ?.getBoundingClientRect()
    await expect(
      Math.abs((icon?.right ?? 0) - (list?.right ?? 0)),
    ).toBeLessThanOrEqual(1)
  },
}

/** One group: a dot and no line. */
export const OneGroup: Story = {
  args: { children: null },
  render: () => (
    <Box maxW="520px">
      <Timeline aria-label="Payment">
        <TimelineGroup heading="Payment" headingAs="h2">
          <Text fontSize="sm" pt={1}>
            Cash, Bank transfer
          </Text>
        </TimelineGroup>
      </Timeline>
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('heading', { level: 2, name: 'Payment' }),
    ).toBeVisible()
    await expect(canvas.getByRole('list', { name: 'Payment' })).toBeVisible()
    const group = canvasElement.querySelector(
      '[data-timeline-group]',
    ) as HTMLElement
    await expect(getComputedStyle(group, '::before').display).toBe('none')
  },
}
