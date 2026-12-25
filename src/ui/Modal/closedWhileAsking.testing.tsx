/**
 * A dialog closed before the answer to its question came. Story helpers, not
 * part of the app.
 */

import { type ReactNode, useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { AppToastHost, appToaster } from '@/utils/appToast'

/** An answer late enough for the dialog to be closed first (`StoryResponse`). */
export const LATE = { afterMs: 600 } as const

/** Holds a dialog open until it is closed, on a page that shows pop-ups. */
export function Closable({
  children,
}: {
  children: (open: boolean, setOpen: (next: boolean) => void) => ReactNode
}) {
  const [open, setOpen] = useState(true)
  // What an earlier story left must not stand in for this one's pop-up.
  useState(() => appToaster.remove())
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open again
      </button>
      {children(open, setOpen)}
      <AppToastHost />
    </>
  )
}

/**
 * Cancels the dialog that is still asking. Why it failed is then a pop-up, once,
 * and is not waiting in the dialog the next time it opens.
 */
export async function expectPopUpAfterClosing(
  canvasElement: HTMLElement,
  { dialog, reason }: { dialog: string; reason: string },
) {
  const page = within(canvasElement.ownerDocument.body)
  await userEvent.click(page.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(page.queryByRole('dialog')).toBeNull())
  const said = await page.findByText(reason, {}, { timeout: 3000 })
  await expect(said.closest('[data-scope="toast"]')).not.toBeNull()

  await userEvent.click(page.getByRole('button', { name: 'Open again' }))
  const again = await page.findByRole('dialog', { name: dialog })
  // It fades in: what a story looks for next can be seen from here.
  await waitFor(() => expect(again).toBeVisible())
  await expect(within(again).queryByText(reason)).toBeNull()
  await expect(page.getAllByText(reason)).toHaveLength(1)
}
