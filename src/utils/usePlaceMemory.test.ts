import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type PlaceMemory = typeof import('./usePlaceMemory')

/** A window at an address, with the events the arrival rule listens for. */
function fakeWindow(load: { type: string; name: string } | null = null) {
  const target = new EventTarget()
  return Object.assign(target, {
    location: {
      origin: 'https://slashie.test',
      pathname: '/tasks',
      search: '',
    },
    performance: { getEntriesByType: () => (load ? [load] : []) },
  })
}

function memoryStorage() {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
}

/** The module as a fresh document would load it. */
async function load(
  window: ReturnType<typeof fakeWindow>,
  storage: unknown = memoryStorage(),
): Promise<PlaceMemory> {
  vi.resetModules()
  vi.stubGlobal('window', window)
  vi.stubGlobal('sessionStorage', storage)
  // Nothing here is pressed on a card (see the browser test for that).
  vi.stubGlobal('Element', class {})
  vi.stubGlobal('KeyboardEvent', class {})
  return import('./usePlaceMemory')
}

let window: ReturnType<typeof fakeWindow>
let places: PlaceMemory

beforeEach(async () => {
  window = fakeWindow()
  places = await load(window)
})

afterEach(() => vi.unstubAllGlobals())

describe('which arrivals are by Back', () => {
  it('a visit from the menu or a link is not', () => {
    expect(places.isGoingBack()).toBe(false)
  })

  it('the browser Back and Forward are', () => {
    window.dispatchEvent(new Event('popstate'))
    expect(places.isGoingBack()).toBe(true)
  })

  it("a page's own Back is, once it says where it goes", () => {
    places.markBack('/zh-hk/tasks')
    expect(places.isGoingBack()).toBe(true)
  })

  it.each(['pointerdown', 'keydown', 'touchstart', 'wheel'])(
    'ends at the next %s: what they open now is a fresh visit',
    (type) => {
      window.dispatchEvent(new Event('popstate'))
      window.dispatchEvent(new Event(type))
      expect(places.isGoingBack()).toBe(false)
    },
  )

  it('a sideways swipe does not end it, as it is the Back itself', () => {
    window.dispatchEvent(new Event('popstate'))
    window.dispatchEvent(
      Object.assign(new Event('wheel'), { deltaX: -40, deltaY: 2 }),
    )
    expect(places.isGoingBack()).toBe(true)
  })

  it('a document loaded by Back is one, a reload is not', async () => {
    const at = 'https://slashie.test/tasks'
    const back = await load(fakeWindow({ type: 'back_forward', name: at }))
    expect(back.isGoingBack()).toBe(true)
    const reload = await load(fakeWindow({ type: 'reload', name: at }))
    expect(reload.isGoingBack()).toBe(false)
  })
})

describe('the places kept', () => {
  it('are kept by address, query and all', () => {
    places.savePlace('/search?q=tap', 340.6)
    places.savePlace('/search', 80)
    expect(places.readPlace('/search?q=tap')).toBe(341)
    expect(places.readPlace('/search')).toBe(80)
    expect(places.readPlace('/tasks')).toBe(0)
  })

  it('forget one that is back at the top', () => {
    places.savePlace('/tasks', 500)
    places.savePlace('/tasks', 0)
    expect(places.readPlace('/tasks')).toBe(0)
  })

  it('drop the oldest past the cap', () => {
    for (let i = 0; i <= places.PLACES_KEPT; i += 1) {
      places.savePlace(`/tasks/${i}`, 100)
    }
    expect(places.readPlace('/tasks/0')).toBe(0)
    expect(places.readPlace('/tasks/1')).toBe(100)
    expect(places.readPlace(`/tasks/${places.PLACES_KEPT}`)).toBe(100)
  })

  it('are all gone after clearPlaces, and so is a Back on its way', () => {
    places.savePlace('/tasks', 500)
    places.markBack('/tasks')
    places.clearPlaces()
    expect(places.readPlace('/tasks')).toBe(0)
    expect(places.isGoingBack()).toBe(false)
  })

  it('never throw without storage', async () => {
    const blocked = () => {
      throw new Error('SecurityError')
    }
    const without = await load(fakeWindow(), {
      getItem: blocked,
      setItem: blocked,
      removeItem: blocked,
    })
    expect(() => without.savePlace('/tasks', 500)).not.toThrow()
    expect(without.readPlace('/tasks')).toBe(0)
    expect(() => without.clearPlaces()).not.toThrow()
  })
})
