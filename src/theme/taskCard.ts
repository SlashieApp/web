/**
 * Search task cards keep one narrow height (FE-384, same rule as Expo): a
 * reserved badge and price row, and one title line, two on a narrow card.
 * Line counts are unitless. Heights are CSS lengths.
 */
export const taskCardLayout = {
  titleLines: 1,
  narrowTitleLines: 2,
  titleLineHeight: 1.3,
  metaLineHeight: 1.25,
  // The small Badge's height (FE-442): 26px, so a card with a badge is no
  // taller than one without.
  badgeRowMinHeight: '1.625rem',
  /**
   * The photo: a 96 square on the card's left, cropped to fit. It does not
   * stretch when the text is taller.
   */
  photoWidth: '96px',
} as const

/**
 * A narrow card, asked from inside the words beside the photo. A phone's card
 * leaves them 130 to 250; the laptop search list's leaves them 300.
 */
export const TASK_CARD_NARROW = '@container (width < 17rem)'

export const taskCardTitleMinHeight = `${taskCardLayout.titleLines * taskCardLayout.titleLineHeight}em`
export const taskCardMetaMinHeight = `${taskCardLayout.metaLineHeight}em`
