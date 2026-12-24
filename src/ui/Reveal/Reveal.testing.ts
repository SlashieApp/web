import { expect, waitFor } from 'storybook/test'

/**
 * Story-only: resolves once every `Reveal` under `root` has finished moving
 * (open and at rest, or folded away and gone). Measure after it: a gap read
 * mid-slide is not the gap.
 */
export async function revealsSettled(root: HTMLElement) {
  await waitFor(() => {
    expect(root.querySelectorAll('[data-reveal-at-rest="false"]').length).toBe(
      0,
    )
    // "At rest" is a timer: on a busy machine the slide can end after it.
    const sliding = [...root.querySelectorAll('[data-reveal]')].flatMap(
      (fold) =>
        fold
          .getAnimations({ subtree: true })
          .filter((animation) => animation instanceof CSSTransition),
    )
    expect(sliding).toHaveLength(0)
  })
}
