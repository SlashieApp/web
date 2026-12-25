/**
 * After a check that belongs to a field fails: moves focus to the first control
 * marked invalid in the form that was submitted, once its error is drawn (hence
 * the timer). A screen reader then says the field with its error (the field's
 * `aria-describedby`), and a keyboard user is back in the field they have to
 * fix.
 */
export function focusFirstInvalid(form: HTMLElement | null): void {
  window.setTimeout(() => {
    form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, 0)
}
