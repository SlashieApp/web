import { showFieldMessage } from '@/utils/showFieldMessage'

/** How often to look for the field: a busy page draws its error a little later. */
const TRIES = 5

/**
 * After a check that belongs to a field fails: moves focus to the first field
 * marked invalid in the form that was submitted, once its error is drawn (hence
 * the timer), and brings that error into view. A screen reader then says the
 * field with its error (the field's `aria-describedby`), and a keyboard user is
 * back in the field they have to fix.
 *
 * In the field it is the control marked invalid. A field with none that can
 * take it gives the box its items sit in (the portfolio, whose first button
 * takes a photo away), else its first control (a choice group's first choice).
 */
export function focusFirstInvalid(
  form: HTMLElement | null,
  tries = TRIES,
): void {
  if (!form || tries === 0) return
  window.setTimeout(() => {
    const field = form.querySelector<HTMLElement>(
      '[data-invalid], [aria-invalid="true"]',
    )
    if (!field) {
      focusFirstInvalid(form, tries - 1)
      return
    }
    const inside = (selector: string) =>
      field.querySelectorAll<HTMLElement>(selector)
    const controls = [
      field,
      ...inside('[aria-invalid="true"]'),
      ...inside('[data-focus-group]'),
      ...inside('input, textarea, button'),
    ]
    for (const control of controls) {
      control.focus()
      if (document.activeElement === control) {
        showFieldMessage(control)
        return
      }
    }
  }, 0)
}
