import { describe, expect, it, vi } from 'vitest'

import { generateMetadata } from './layout'

const { task } = vi.hoisted(() => ({ task: vi.fn() }))

vi.mock('@/i18n/getRequestLocale', () => ({
  getRequestLocale: async () => 'zh-hk',
}))
vi.mock('./helpers/getTaskForTaskDetailPage', () => ({
  getTaskForTaskDetailPage: async () => ({ task: task() }),
}))

const metadata = () =>
  generateMetadata({ params: Promise.resolve({ slug: 'task-1' }) })

describe('the picture on a shared task (FE-677)', () => {
  it("is the task's first photo", async () => {
    const photo = 'https://cdn.example.com/shelves.jpg'
    task.mockReturnValue({ title: 'Shelves', images: [photo] })
    const { openGraph, twitter } = await metadata()
    expect(openGraph?.images).toEqual([{ url: photo }])
    expect(twitter?.images).toEqual([photo])
  })

  it.each([
    ['has no photo', { title: 'Shelves', images: [] }],
    ['cannot be read', null],
  ])("is Slashie's when the task %s", async (_, value) => {
    task.mockReturnValue(value)
    const { openGraph, twitter } = await metadata()
    const slashie = [
      expect.objectContaining({ url: '/images/share-zh-hk.png' }),
    ]
    expect(openGraph?.images).toEqual(slashie)
    expect(twitter?.images).toEqual(slashie)
  })
})
