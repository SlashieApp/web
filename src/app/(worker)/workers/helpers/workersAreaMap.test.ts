import { afterEach, describe, expect, it, vi } from 'vitest'

import { FINGER_MQ } from '@/theme/breakpoints'

import { createWorkersAreaMapController } from './workersAreaMap'

/** The options each map was made with. */
const made = vi.hoisted(() => [] as Record<string, unknown>[])

vi.mock('@/utils/ensureMapboxStyles', () => ({
  ensureMapboxStyles: () => Promise.resolve(),
}))
vi.mock('mapbox-gl', () => ({
  default: {
    accessToken: '',
    Map: class {
      scrollZoom = { disable() {} }
      constructor(options: Record<string, unknown>) {
        made.push(options)
      }
      on() {}
    },
  },
}))

const LOCALE = { 'TouchPanBlocker.Message': 'Use two fingers to move the map' }

async function mapFor(finger: boolean) {
  made.length = 0
  vi.stubGlobal('window', {
    matchMedia: (query: string) => ({
      matches: finger && query === FINGER_MQ,
    }),
  })
  createWorkersAreaMapController({
    container: {} as HTMLDivElement,
    accessToken: 'token',
    lat: 51.5,
    lng: -0.1,
    radiusMiles: 10,
    themeMode: 'light',
    locale: LOCALE,
  })
  await vi.waitFor(() => expect(made).toHaveLength(1))
  return made[0]
}

describe('the workers banner map (FE-753)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('takes two fingers to move where a finger is the main pointer', async () => {
    expect((await mapFor(true))?.cooperativeGestures).toBe(true)
  })

  it('is as before with a mouse', async () => {
    expect((await mapFor(false))?.cooperativeGestures).toBe(false)
  })

  it('shows its hints in the words it is given', async () => {
    expect((await mapFor(true))?.locale).toEqual(LOCALE)
  })
})
