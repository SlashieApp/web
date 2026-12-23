/**
 * After a Continue that could not go on: the first thing with a problem in
 * `container` comes to the middle of the screen and takes the focus, so an
 * error below the fold is never missed. The control inside it takes the focus;
 * a note with no control (the map's) takes it itself when it has a `tabIndex`.
 * False when there is nothing to show.
 */
export function showFirstProblem(container: HTMLElement): boolean {
  const field = container.querySelector<HTMLElement>(
    '[data-invalid], [aria-invalid="true"]',
  )
  if (!field) return false
  field.scrollIntoView({ block: 'center' })
  const control = field.matches('input, textarea, button')
    ? field
    : field.querySelector<HTMLElement>('input, textarea, button')
  ;(control ?? field).focus({ preventScroll: true })
  return true
}
