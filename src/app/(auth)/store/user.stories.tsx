import { gql } from '@apollo/client/core'
import { ApolloProvider } from '@apollo/client/react'
import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { storyMe, stubAuthCookie } from '@/app/(auth)/helpers/authStoryFixtures'
import { FeedbackDialogProvider } from '@/ui/FeedbackDialog/FeedbackDialogProvider'
import { Header } from '@/ui/Header'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { apolloClient, clearSessionCache } from '@/utils/apolloClient'
import { Button } from '@ui'

import { useUserStore } from './user'

const PAGE_DATA = gql`
  query PageData {
    task {
      id
    }
  }
`

/** The page's own request: what its Try again asks for, never the account. */
const askForThePage = () =>
  apolloClient
    .query({ query: PAGE_DATA, fetchPolicy: 'network-only' })
    .catch(() => undefined)

/** Swapped in for `fetch`, so the app's own client runs with no network. */
const api = { up: false }

async function storyFetch(_url: unknown, init?: RequestInit) {
  if (!api.up) throw new TypeError('Failed to fetch')
  const asked = JSON.parse(String(init?.body)).operationName
  const data =
    asked === 'Me'
      ? { me: { __typename: 'User', ...storyMe() } }
      : { task: null }
  return new Response(JSON.stringify({ data }), {
    headers: { 'content-type': 'application/json' },
  })
}

/**
 * FE-746: the session check (`getUser`) with the connection down. The app's
 * real store and client, under the app's header.
 */
const meta = {
  title: 'Auth/Status/LostConnection',
  parameters: {
    layout: 'fullscreen',
    nextjs: { navigation: { pathname: '/workers' } },
    ...viewportAt(1366).parameters,
  },
  globals: viewportAt(1366).globals,
  beforeEach: () => {
    const realFetch = window.fetch
    api.up = false
    window.fetch = storyFetch as typeof window.fetch
    const signOut = stubAuthCookie()
    useUserStore.setState({ user: null, me: null, isLoading: false })
    return async () => {
      window.fetch = realFetch
      signOut()
      useUserStore.setState({ user: null, me: null, isLoading: false })
      await clearSessionCache()
    }
  },
  render: () => (
    <ApolloProvider client={apolloClient}>
      <FeedbackDialogProvider onSubmit={async () => true}>
        <Header hasSession />
        <Box p={6}>
          <Button onClick={() => void askForThePage()}>Try again</Button>
        </Box>
      </FeedbackDialogProvider>
    </ApolloProvider>
  ),
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/**
 * The account did not load. Once the page's own Try again gets an answer, the
 * account loads too, so nobody has to reload the page to be themselves again.
 */
export const AccountComesBackWithTheConnection: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const here = window.location.href
    const retry = canvas.getByRole('button', { name: 'Try again' })

    await userEvent.click(retry)
    await expect(
      canvas.queryByRole('button', { name: 'Account menu' }),
    ).toBeNull()
    // The account has been asked for and has not come. They are still signed
    // in, so the header does not offer Log in.
    await waitFor(() => expect(useUserStore.getState().isLoading).toBe(false))
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(canvas.getByLabelText('Loading account')).toBeVisible()
    await expect(canvas.queryByRole('link', { name: 'Log in' })).toBeNull()

    api.up = true
    await userEvent.click(retry)
    await expect(
      await canvas.findByRole('button', { name: 'Account menu' }),
    ).toBeVisible()
    await expect(canvas.queryByRole('link', { name: 'Log in' })).toBeNull()
    await expect(window.location.href).toBe(here)
  },
}
