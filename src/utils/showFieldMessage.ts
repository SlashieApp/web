/**
 * Brings what is wrong with a field into view, once it is drawn (hence the
 * timer). On a small phone the field can be in view with the words under it
 * behind the dialog's buttons. The words are the alert that `control`, or the
 * group round it, is described by; a field with nothing wrong stays put.
 */
export function showFieldMessage(control: Element) {
  window.setTimeout(() => {
    const ids = control
      .closest('[aria-describedby]')
      ?.getAttribute('aria-describedby')
    for (const id of ids?.split(' ') ?? []) {
      const words = document.getElementById(id)
      if (words?.getAttribute('role') === 'alert')
        words.scrollIntoView({ block: 'nearest' })
    }
  }, 0)
}
