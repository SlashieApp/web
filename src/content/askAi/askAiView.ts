/** What the Ask AI button is for this account (FE-769). */
export type AskAiViewName =
  /** Switched off in the API, or not known yet: nothing shows. */
  | 'askAi.off'
  /** Without Slashie Pro: the button shows with the Pro tag and a lock. */
  | 'askAi.locked'
  | 'askAi.ready'

/** The API checks both again, and answers `ASK_AI_OFF` or `PRO_REQUIRED`. */
export function getAskAiView({
  enabled,
  signedIn,
  hasPro,
}: {
  enabled: boolean | undefined
  signedIn: boolean
  hasPro: boolean
}): AskAiViewName {
  if (!enabled || !signedIn) return 'askAi.off'
  return hasPro ? 'askAi.ready' : 'askAi.locked'
}
