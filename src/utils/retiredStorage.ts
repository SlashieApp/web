/**
 * Browser storage Slashie used to keep and no longer does. Cleared once when
 * the site opens, so a returning browser holds only what the Cookie Policy
 * lists.
 *
 * `slashie.last-sign-in`: how this browser last signed in. Nothing has read
 * it since FE-668, and FE-669 stopped writing it and took it out of the policy.
 *
 * Temporary: FE-670 deletes this file and its call once old browsers have had
 * time to open the site (not before 21 March 2027).
 */
export const RETIRED_STORAGE_KEYS = ['slashie.last-sign-in'] as const

export function clearRetiredStorage(): void {
  if (typeof window === 'undefined') return
  try {
    for (const key of RETIRED_STORAGE_KEYS) {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Storage blocked: nothing was kept, so there is nothing to clear.
  }
}
