/** What is at the foot of a conversation's timeline. */
export type TimelineTail = {
  threadId: string
  /** The newest item the server has sent. */
  newestId: string | undefined
  newestIsMine: boolean
  /** Your messages still in the outbox, by local id. */
  unsentIds: readonly string[]
}

/**
 * What a change at the foot does to the reader (FE-747): `end` takes them
 * there, `offer` leaves them where they are and shows "New message", `stay`
 * does nothing. `atEnd` is where they were before the change.
 */
export type TailMove = 'end' | 'offer' | 'stay'

export function tailMove(
  previous: TimelineTail | null,
  next: TimelineTail,
  atEnd: boolean,
): TailMove {
  // Nothing to compare with: a conversation opens at its newest item.
  if (
    previous?.threadId !== next.threadId ||
    (!previous.newestId && !previous.unsentIds.length)
  ) {
    return next.newestId || next.unsentIds.length ? 'end' : 'stay'
  }
  // You just sent one.
  if (next.unsentIds.some((id) => !previous.unsentIds.includes(id))) {
    return 'end'
  }
  if (!next.newestId || next.newestId === previous.newestId) return 'stay'
  if (atEnd) return 'end'
  if (!next.newestIsMine) return 'offer'
  // Yours, from the server. While one of yours was in the outbox this is its
  // copy taking its place, which moves nobody.
  return previous.unsentIds.length ? 'stay' : 'end'
}
