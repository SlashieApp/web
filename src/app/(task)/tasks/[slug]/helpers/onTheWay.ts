/**
 * What "How far away are you?" offers (FE-718, Ryan 23 Dec 2026): about how
 * many minutes, then null for "Longer, or not sure". The API takes these and
 * no others (`markOrderOnTheWay`). The app has the same list.
 */
export const ON_THE_WAY_CHOICES: readonly (number | null)[] = [10, 20, 30, null]
