import { describe, expect, it } from 'vitest'

import { taskMapBag } from '../taskMapCopy'
import type { TaskMapTask } from '../types'
import { pinAriaLabel, pinMilesText, pinPriceText } from './content'

const task = {
  id: 'task-1',
  title: 'Mount a TV',
  priceLabel: '£120',
  distanceLabel: '1.2 mi away',
} as TaskMapTask
const en = taskMapBag.en

describe('pin content', () => {
  it('uses price and distance for the pin label', () => {
    expect(pinPriceText(task)).toBe('£120')
    expect(pinMilesText(task)).toBe('1.2 mi away')
  })

  it('only names a pin that is not selected, since the first tap selects it', () => {
    expect(pinAriaLabel(task, en)).toBe('£120, 1.2 mi away')
    expect(pinAriaLabel(task, en, false)).toBe('£120, 1.2 mi away')
  })

  it('announces that activating the selected pin opens task detail', () => {
    expect(pinAriaLabel(task, en, true)).toBe(
      '£120, 1.2 mi away. View task details.',
    )
  })

  it('says it in Chinese on the Chinese site (FE-675)', () => {
    const zhTask = { ...task, distanceLabel: '距離 1.2 英里' }
    expect(pinAriaLabel(zhTask, taskMapBag.zh_hk, true)).toBe(
      '£120, 距離 1.2 英里。查看任務詳情。',
    )
  })

  it('drops the distance slot without a reference location', () => {
    const noDistance = { ...task, distanceLabel: null }
    expect(pinMilesText(noDistance)).toBeNull()
    expect(pinMilesText({ ...task, distanceLabel: '  ' })).toBeNull()
    expect(pinAriaLabel(noDistance, en)).toBe('£120')
    expect(pinAriaLabel(noDistance, en, true)).toBe('£120. View task details.')
  })
})
