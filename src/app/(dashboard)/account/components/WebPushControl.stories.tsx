import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  type StoryResponse,
  StorySeed,
  withSession,
} from '@/app/(auth)/helpers/authStoryDecorator'

import { WebPushControl } from './WebPushControl'
import { STORY_VAPID_KEY, seedVapidKey } from './accountStoryFixtures'

const meta = {
  title: 'Dashboard/Account/WebPushControl',
  component: WebPushControl,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof WebPushControl>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Stands in for a browser's push support: no Notifications API at all,
 * notifications already allowed with a live subscription, or blocked.
 */
function withBrowserPush(
  mode: 'unsupported' | 'subscribed' | 'denied',
): Decorator {
  let restore = () => {}
  const apply = () => {
    restore()
    if (mode === 'unsupported') {
      const original = window.Notification
      Reflect.deleteProperty(window, 'Notification')
      restore = () => {
        window.Notification = original
      }
      return
    }
    if (mode === 'denied') {
      const request = Notification.requestPermission
      Notification.requestPermission = async () => 'denied'
      restore = () => {
        Notification.requestPermission = request
      }
      return
    }
    const permission = Object.getOwnPropertyDescriptor(
      Notification,
      'permission',
    )
    Object.defineProperty(Notification, 'permission', {
      configurable: true,
      get: () => 'granted',
    })
    const registration = {
      pushManager: {
        getSubscription: async () => ({
          endpoint: 'https://push.example/story',
        }),
      },
    }
    Object.defineProperty(navigator.serviceWorker, 'getRegistration', {
      configurable: true,
      value: async () => registration,
    })
    restore = () => {
      if (permission)
        Object.defineProperty(Notification, 'permission', permission)
      Reflect.deleteProperty(navigator.serviceWorker, 'getRegistration')
    }
  }
  return (Story) => (
    <StorySeed apply={apply} reset={() => restore()}>
      <Story />
    </StorySeed>
  )
}

const toggle = (canvas: ReturnType<typeof within>) =>
  canvas.findByRole('checkbox', { name: 'Browser notifications' })

const UNAVAILABLE = 'Browser notifications aren’t available right now.'

const tryAgain = (canvas: ReturnType<typeof within>) =>
  canvas.queryByRole('button', { name: 'Try again' })

/**
 * A story API for the push key whose answer the story can change, as a
 * connection that comes back would.
 */
function keyApi(first: StoryResponse) {
  const api = { answer: first, asked: 0 }
  const story: Story = {
    beforeEach: () => {
      api.answer = first
      api.asked = 0
    },
    decorators: [
      withSession({
        responses: {
          get WebPushVapidPublicKey() {
            api.asked += 1
            return api.answer
          },
        },
      }),
    ],
  }
  return { api, story }
}

const keyAnswer = (key: string | null): StoryResponse => ({
  kind: 'data',
  data: { webPushVapidPublicKey: key },
  afterMs: 100,
})

const offline: StoryResponse = { kind: 'networkError' }

/** Server and browser both support push, notifications off: the switch is ready. */
export const Available: Story = {
  decorators: [withSession({ seed: seedVapidKey(STORY_VAPID_KEY) })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(async () => expect(await toggle(canvas)).toBeEnabled())
    await expect(await toggle(canvas)).not.toBeChecked()
  },
}

/** Notifications already allowed and subscribed: the switch is on. */
export const Subscribed: Story = {
  decorators: [
    withBrowserPush('subscribed'),
    withSession({ seed: seedVapidKey(STORY_VAPID_KEY) }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(async () => expect(await toggle(canvas)).toBeChecked())
  },
}

/** Waiting for the server's push key: the switch is disabled. */
export const LoadingServerKey: Story = {
  decorators: [withSession()],
  play: async ({ canvasElement }) => {
    await expect(await toggle(within(canvasElement))).toBeDisabled()
  },
}

/** The server has no push key configured: explains why and stays off. */
export const ServerNotConfigured: Story = {
  decorators: [withSession({ seed: seedVapidKey(null) })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(UNAVAILABLE)).toBeVisible()
    await expect(await toggle(canvas)).toBeDisabled()
    await expect(tryAgain(canvas)).toBeNull()
  },
}

const lost = keyApi(offline)

/**
 * The key couldn't be loaded: Try again, outside the switch's label. The line
 * stays as it is while it asks, is read out if it fails again, and the switch
 * takes the focus once it works.
 */
export const LoadFailed: Story = {
  ...lost.story,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(UNAVAILABLE)).toBeVisible()
    const retry = canvas.getByRole('button', { name: 'Try again' })
    await expect(retry.closest('label')).toBeNull()
    await expect(await toggle(canvas)).toBeDisabled()
    await expect(canvas.queryByRole('alert')).toBeNull()

    const said: boolean[] = []
    const observer = new MutationObserver(() =>
      said.push(canvas.queryByText(UNAVAILABLE) !== null),
    )
    observer.observe(canvasElement, {
      childList: true,
      characterData: true,
      subtree: true,
    })
    lost.api.answer = { kind: 'graphqlError', code: 'INTERNAL', afterMs: 100 }
    await userEvent.click(retry)
    await expect(retry).toHaveAttribute('aria-disabled', 'true')
    await expect(retry).toHaveAccessibleName('Try again')
    await waitFor(() =>
      expect(retry).not.toHaveAttribute('aria-disabled', 'true'),
    )
    observer.disconnect()
    await expect(said.length).toBeGreaterThan(0)
    await expect(said).not.toContain(false)
    await expect(canvas.getByRole('alert')).toHaveTextContent(UNAVAILABLE)
    await expect(retry).toHaveFocus()

    lost.api.answer = keyAnswer(STORY_VAPID_KEY)
    await userEvent.keyboard('{Enter}')
    const input = await toggle(canvas)
    await waitFor(() => expect(input).toHaveFocus())
    await expect(input).toBeEnabled()
    await expect(tryAgain(canvas)).toBeNull()
    await expect(canvas.queryByText(UNAVAILABLE)).toBeNull()
  },
}

const noKey = keyApi(offline)

/** Asked again, the server has no key: the button goes, the row has the focus. */
export const LoadFailedThenNoKey: Story = {
  ...noKey.story,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const retry = await canvas.findByRole('button', { name: 'Try again' })
    noKey.api.answer = keyAnswer(null)
    await userEvent.click(retry)
    await waitFor(() => expect(tryAgain(canvas)).toBeNull())
    await expect(canvas.getByText(UNAVAILABLE)).toBeVisible()
    await waitFor(async () =>
      expect((await toggle(canvas)).closest('[tabindex="-1"]')).toHaveFocus(),
    )
  },
}

const older = keyApi({
  kind: 'graphqlError',
  code: 'GRAPHQL_VALIDATION_FAILED',
  message: 'Cannot query field "webPushVapidPublicKey" on type "Query".',
})

/** An API older than the website can't be asked: no Try again. */
export const OlderApi: Story = {
  ...older.story,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(UNAVAILABLE)).toBeVisible()
    await expect(tryAgain(canvas)).toBeNull()
  },
}

const suspended = keyApi(offline)

/** Suspended, the switch can't be used whatever the answer: no Try again. */
export const LoadFailedSuspended: Story = {
  ...suspended.story,
  args: { disabled: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(UNAVAILABLE)).toBeVisible()
    await expect(tryAgain(canvas)).toBeNull()
  },
}

const unsupported = keyApi(offline)

/** No browser support: nothing to try, whatever the request does. */
export const LoadFailedUnsupported: Story = {
  ...unsupported.story,
  decorators: [
    withBrowserPush('unsupported'),
    ...(unsupported.story.decorators as Decorator[]),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => expect(unsupported.api.asked).toBeGreaterThan(0))
    await expect(
      await canvas.findByText('This browser doesn’t support notifications.'),
    ).toBeVisible()
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(tryAgain(canvas)).toBeNull()
  },
}

/** The browser has no Notifications API: explains why and stays off. */
export const BrowserUnsupported: Story = {
  decorators: [
    withBrowserPush('unsupported'),
    withSession({ seed: seedVapidKey(STORY_VAPID_KEY) }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('This browser doesn’t support notifications.'),
    ).toBeVisible()
    await expect(await toggle(canvas)).toBeDisabled()
  },
}

/** Turning it on when the browser blocks notifications: says how to allow them. */
export const DeniedByBrowser: Story = {
  decorators: [
    withBrowserPush('denied'),
    withSession({ seed: seedVapidKey(STORY_VAPID_KEY) }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(async () => expect(await toggle(canvas)).toBeEnabled())
    await userEvent.click(await toggle(canvas))
    await expect(
      await canvas.findByText(
        'Notifications stay off until you allow them in the browser.',
      ),
    ).toBeVisible()
    await expect(await toggle(canvas)).not.toBeChecked()
  },
}
