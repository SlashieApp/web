import { beforeEach, describe, expect, it } from 'vitest'

import { appToaster, showAppToast, toastDuration } from './appToast'

/** Newest first. */
const shown = () => appToaster.getVisibleToasts()
const titles = () => shown().map((toast) => toast.title)

beforeEach(() => {
  for (const toast of shown()) appToaster.remove(toast.id)
})

describe('toastDuration', () => {
  it('gives a success 5s, however long', () => {
    expect(toastDuration('success', 10)).toBe(5000)
    expect(toastDuration('success', 200)).toBe(5000)
  })

  it('gives a warning or an error at least 8s, longer for longer text', () => {
    expect(toastDuration('error', 20)).toBe(8000)
    expect(toastDuration('warning', 80)).toBe(8000)
    expect(toastDuration('error', 130)).toBe(11000)
  })
})

describe('showAppToast', () => {
  it('counts the title and the description', () => {
    showAppToast({
      title: 'a'.repeat(60),
      description: 'b'.repeat(70),
      type: 'error',
    })
    expect(shown()[0]?.duration).toBe(11000)
  })

  it('replaces the same message with a new pop-up, so its time starts again', () => {
    showAppToast({ title: 'Couldn’t save', type: 'error' })
    const first = shown()[0]?.id
    showAppToast({ title: 'Couldn’t save', type: 'error' })
    expect(shown()).toHaveLength(1)
    expect(shown()[0]?.id).not.toBe(first)
  })

  it('shows at most three, the oldest making room', () => {
    for (const title of ['one', 'two', 'three', 'four']) {
      showAppToast({ title })
    }
    expect(titles()).toEqual(['four', 'three', 'two'])
  })

  it('keeps one that stays until closed while timed ones can make room', () => {
    showAppToast({ title: 'stays', duration: Number.POSITIVE_INFINITY })
    for (const title of ['one', 'two', 'three']) showAppToast({ title })
    expect(titles()).toEqual(['three', 'two', 'stays'])
  })
})
