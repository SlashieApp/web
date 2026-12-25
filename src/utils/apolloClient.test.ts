import { gql } from '@apollo/client/core'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

// Analytics only records the failure; its UI imports don't load in node.
const { captureApiError } = vi.hoisted(() => ({ captureApiError: vi.fn() }))
vi.mock('@/utils/analytics', () => ({
  captureApiError,
  getCurrentRoute: () => '/messages/t1',
}))

/** A one-cookie jar, enough for the auth token helpers. */
const jar = new Map<string, string>()
const documentStub = {
  get cookie() {
    return [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
  },
  set cookie(line: string) {
    const [pair, ...attrs] = line.split(';').map((s) => s.trim())
    const [name, value = ''] = (pair ?? '').split('=')
    if (!name) return
    if (attrs.some((a) => a.toLowerCase() === 'max-age=0') || !value) {
      jar.delete(name)
    } else {
      jar.set(name, value)
    }
  },
}

const answer = (body: object) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })

/** The API says "your session is over". */
const sessionOver = async () =>
  answer({
    data: null,
    errors: [
      { message: 'UNAUTHENTICATED', extensions: { code: 'UNAUTHENTICATED' } },
    ],
  })

const fetchStub = vi.fn<() => Promise<Response>>(sessionOver)

const SEED = gql`
  query Seed {
    me {
      id
      email
    }
  }
`
const OTHER = gql`
  query Other {
    me {
      id
    }
  }
`

const SEND = gql`
  mutation Send {
    sendMessage {
      id
    }
  }
`

let client: typeof import('./apolloClient')
let auth: typeof import('./auth')

beforeAll(async () => {
  vi.stubGlobal('document', documentStub)
  vi.stubGlobal('fetch', fetchStub)
  client = await import('./apolloClient')
  auth = await import('./auth')
})

afterAll(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  jar.clear()
  captureApiError.mockClear()
  fetchStub.mockImplementation(sessionOver)
  client.apolloClient.cache.writeQuery({
    query: SEED,
    data: { me: { __typename: 'User', id: 'u1', email: 'a@example.com' } },
  })
})

const cached = () =>
  client.apolloClient.cache.extract() as Record<string, unknown>

/** FE-474: what one person's session cached never reaches the next person. */
describe('session cache', () => {
  it('clearSessionCache empties the cache', async () => {
    expect(Object.keys(cached())).not.toHaveLength(0)
    await client.clearSessionCache()
    expect(cached()).toEqual({})
  })

  it('clearSessionCache forgets where the last person was and what they searched for', async () => {
    const removeItem = vi.fn()
    vi.stubGlobal('sessionStorage', { removeItem })
    await client.clearSessionCache()
    expect(removeItem.mock.calls.flat().sort()).toEqual([
      'slashie.last-search-href',
      'slashie.last-search-pick',
      'slashie.last-tasks-href',
      'slashie.places',
      'slashie.search-list-open',
    ])
  })

  it('a request the API refuses as signed out drops the token and the cache', async () => {
    auth.setAuthToken('old-token')
    expect(auth.getAuthToken()).toBe('old-token')
    await client.apolloClient
      .query({ query: OTHER, fetchPolicy: 'network-only' })
      .catch(() => undefined)
    expect(auth.getAuthToken()).toBeNull()
    await vi.waitFor(() => expect(cached()).toEqual({}))
  })
})

/**
 * FE-746: a request that fails because the connection drops, or the server is
 * down, never moves the person or signs them out. The page says what failed.
 */
describe.each([
  [
    'no connection',
    async () => {
      throw new TypeError('Failed to fetch')
    },
  ],
  [
    'a server fault',
    async () => new Response('<h1>Bad gateway</h1>', { status: 502 }),
  ],
])('%s', (_name, fail) => {
  const location = {
    pathname: '/messages/t1',
    href: 'http://localhost/messages/t1',
    assign: vi.fn(),
    replace: vi.fn(),
    reload: vi.fn(),
  }

  beforeEach(() => {
    vi.stubGlobal('window', { location, setTimeout, clearTimeout })
    auth.setAuthToken('token')
    fetchStub.mockImplementation(fail)
  })

  afterEach(() => {
    vi.stubGlobal('window', undefined)
    location.assign.mockClear()
  })

  const expectStillHere = (operation: string, type: string) => {
    expect(captureApiError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        url_or_operation: operation,
        operation_type: type,
      }),
    )
    expect(location.assign).not.toHaveBeenCalled()
    expect(location.replace).not.toHaveBeenCalled()
    expect(location.reload).not.toHaveBeenCalled()
    expect(location.href).toBe('http://localhost/messages/t1')
    expect(auth.getAuthToken()).toBe('token')
    // What was already loaded is still there to show.
    expect(Object.keys(cached())).not.toHaveLength(0)
  }

  it('a mutation is recorded, and the page and the session stay', async () => {
    await expect(
      client.apolloClient.mutate({ mutation: SEND }),
    ).rejects.toThrow()
    expectStillHere('Send', 'mutation')
  })

  it('a first load is recorded, and the page and the session stay', async () => {
    await expect(
      client.apolloClient.query({ query: OTHER, fetchPolicy: 'network-only' }),
    ).rejects.toThrow()
    expectStillHere('Other', 'query')
  })

  it('a poll is recorded, keeps what is on screen and goes on', async () => {
    const seen: { email?: string; failed: boolean }[] = []
    const watching = client.apolloClient
      .watchQuery<{ me: { email: string } }>({
        query: SEED,
        fetchPolicy: 'cache-and-network',
        pollInterval: 20,
      })
      .subscribe((result) =>
        seen.push({
          email: result.data?.me?.email,
          failed: Boolean(result.error),
        }),
      )
    await vi.waitFor(() =>
      expect(captureApiError.mock.calls.length).toBeGreaterThan(1),
    )
    watching.unsubscribe()
    expectStillHere('Seed', 'query')
    expect(seen).toContainEqual({ email: 'a@example.com', failed: true })
  })
})

/**
 * FE-746: one page can ask for less of a thing than another, and answer last.
 * What the other had of it stays in memory, so Back shows it at once.
 */
describe('asked for in two ways', () => {
  const WHOLE_TASK = gql`
    query WholeTask {
      task(id: "t1") {
        id
        location {
          lat
          lng
          name
          address
        }
      }
    }
  `
  const PUBLIC_TASK = gql`
    query PublicTask {
      task(id: "t1") {
        id
        location {
          lat
          lng
          name
        }
      }
    }
  `
  const taskAt = (location: object) => ({
    task: {
      __typename: 'Task',
      id: 't1',
      location: { __typename: 'TaskLocation', ...location },
    },
  })
  const place = { lat: 51.5, lng: -0.1, name: 'Islington' }
  const address = '1 Example Street'

  it('a task keeps its address when its public part answers last', () => {
    const { cache } = client.apolloClient
    const whole = taskAt({ ...place, address })
    cache.writeQuery({ query: WHOLE_TASK, data: whole })
    cache.writeQuery({ query: PUBLIC_TASK, data: taskAt(place) })
    expect(cache.readQuery({ query: WHOLE_TASK })).toEqual(whole)
  })

  it('a task loses its address once the API no longer gives it', () => {
    const { cache } = client.apolloClient
    const hidden = taskAt({ ...place, address: null })
    cache.writeQuery({
      query: WHOLE_TASK,
      data: taskAt({ ...place, address }),
    })
    cache.writeQuery({ query: WHOLE_TASK, data: hidden })
    expect(cache.readQuery({ query: WHOLE_TASK })).toEqual(hidden)
  })

  const WHOLE_PROFILE = gql`
    query WholeProfile {
      publicProfile(userId: "u2") {
        id
        profile {
          name
          avatarUrl
        }
        worker {
          id
          viewer {
            isSaved
            canAskToQuote
          }
        }
      }
    }
  `
  const ASKABLE = gql`
    query Askable {
      publicProfile(userId: "u2") {
        id
        profile {
          name
        }
        worker {
          id
          viewer {
            canAskToQuote
          }
        }
      }
    }
  `
  const profileWith = (profile: object, viewer: object) => ({
    publicProfile: {
      __typename: 'PublicProfile',
      id: 'u2',
      profile: { __typename: 'PublicUserProfile', name: 'Sam', ...profile },
      worker: {
        __typename: 'PublicProfileWorker',
        id: 'w2',
        viewer: {
          __typename: 'WorkerProfileViewer',
          canAskToQuote: true,
          ...viewer,
        },
      },
    },
  })

  it('a profile keeps the rest when only the name is asked for again', () => {
    const { cache } = client.apolloClient
    const whole = profileWith({ avatarUrl: '/sam.webp' }, { isSaved: true })
    cache.writeQuery({ query: WHOLE_PROFILE, data: whole })
    cache.writeQuery({ query: ASKABLE, data: profileWith({}, {}) })
    expect(cache.readQuery({ query: WHOLE_PROFILE })).toEqual(whole)
  })
})

describe('whenApiAnswers', () => {
  const ask = () =>
    client.apolloClient
      .query({ query: OTHER, fetchPolicy: 'network-only' })
      .catch(() => undefined)

  it('waits through failures, then runs once', async () => {
    const task = vi.fn()
    client.whenApiAnswers(task)
    client.whenApiAnswers(task)

    fetchStub.mockRejectedValue(new TypeError('Failed to fetch'))
    await ask()
    fetchStub.mockImplementation(async () => new Response('', { status: 502 }))
    await ask()
    expect(task).not.toHaveBeenCalled()

    fetchStub.mockImplementation(async () =>
      answer({ data: { me: { __typename: 'User', id: 'u1' } } }),
    )
    await ask()
    await ask()
    expect(task).toHaveBeenCalledOnce()
  })
})
