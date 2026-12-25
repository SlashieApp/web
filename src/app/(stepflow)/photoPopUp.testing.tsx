/**
 * The "photos didn't upload" pop-up, for the create and edit stories. Story
 * helpers, not part of the app.
 */

import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client/core'
import type { Decorator } from '@storybook/nextjs-vite'
import { getRouter } from '@storybook/nextjs-vite/navigation.mock'
import { NEVER, of, throwError } from 'rxjs'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { AppToastHost, appToaster } from '@/utils/appToast'
import { clearAuthToken, setAuthToken } from '@/utils/auth'

/** The task saves (`answers`, by operation), but no photo upload starts. */
export function photoFailingClient(answers: Record<string, object> = {}) {
  return new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink((operation) => {
      const name = operation.operationName ?? ''
      if (name === 'CreateImageUpload') {
        return throwError(() => new TypeError('Network request failed'))
      }
      const data = answers[name]
      return data ? of({ data }) : NEVER
    }),
  })
}

/** A `beforeEach`: signed in, with no pop-up left from another story. */
export function signedInPoster() {
  setAuthToken('story-token')
  appToaster.remove()
  return () => {
    clearAuthToken()
    appToaster.remove()
  }
}

export const withToastHost: Decorator = (Story) => (
  <>
    <Story />
    <AppToastHost />
  </>
)

/** It waits to be closed, and its button goes to `href`. */
export async function expectAddPhotosPopUp(
  canvasElement: HTMLElement,
  href: string,
) {
  const body = within(canvasElement.ownerDocument.body)
  const words = await body.findByText(
    'You can add them to your task now or later.',
  )
  await waitFor(() => expect(words).toBeVisible())
  await expect(appToaster.getVisibleToasts()[0]?.duration).toBe(
    Number.POSITIVE_INFINITY,
  )
  const popUp = words.closest('[data-scope="toast"][data-part="root"]')
  await userEvent.click(
    within(popUp as HTMLElement).getByRole('button', { name: 'Add photos' }),
  )
  await expect(getRouter().push).toHaveBeenCalledWith(href)
}
