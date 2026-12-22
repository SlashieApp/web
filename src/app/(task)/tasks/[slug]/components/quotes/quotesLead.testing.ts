import { expect, waitFor, within } from 'storybook/test'

/**
 * The owner's open task with quotes to choose from (FE-682): the quotes come
 * first, headed by how many there are, then the task itself.
 */
export async function expectQuotesLead(
  canvasElement: HTMLElement,
  count: string,
) {
  const canvas = within(canvasElement)
  const quotes = await canvas.findByRole(
    'heading',
    { level: 2, name: count },
    { timeout: 4000 },
  )
  const task = canvas.getByRole('heading', { level: 2, name: 'Your task' })
  await expect(
    quotes.compareDocumentPosition(task) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  return quotes
}

/** Compare quotes was pressed: the quotes' heading has the focus, on screen under the bars. */
export async function expectAtTheQuotes(heading: HTMLElement) {
  await waitFor(() => expect(heading).toHaveFocus())
  await waitFor(() => {
    const { top, bottom } = heading.getBoundingClientRect()
    expect(top).toBeGreaterThan(0)
    expect(bottom).toBeLessThan(window.innerHeight)
  })
}
