import { TaskStatus, ThreadAttentionKind } from '@codegen/schema'
import type { ThreadFieldsFragment } from '@codegen/schema'

import type { TaskDetailViewName } from '@/app/(task)/tasks/[slug]/views/types'

import { askView } from './getBottomPinView'

export type PendingPin =
  | { kind: 'quotes'; count: number }
  | { kind: 'myQuote' }
  /** `needs`: the view with the words of its second line, when it needs the viewer. */
  | { kind: 'booking'; needs: TaskDetailViewName | null }
  | { kind: 'status' }

/**
 * The top pin a thread will have once its task has loaded, as far as the
 * inbox's row of it can tell: its placeholder is as tall, so the conversation
 * does not move when the pin lands (FE-747). Null when there will be none
 * (`getThreadPinView`). The usual one, a booking, when nothing is known yet.
 */
export function getPendingPin(
  thread: Pick<ThreadFieldsFragment, 'task' | 'attention'> | undefined,
  meId: string | null,
): PendingPin | null {
  if (!thread?.task) return { kind: 'booking', needs: null }
  const { task, attention } = thread
  const party = task.poster?.id === meId ? 'owner' : 'worker'
  if (task.status === TaskStatus.Awarded) {
    const needs = attention ? askView(attention.kind, party) : null
    return { kind: 'booking', needs }
  }
  if (task.status !== TaskStatus.Open) return { kind: 'status' }
  if (attention?.kind === ThreadAttentionKind.CompareQuotes) {
    return { kind: 'quotes', count: attention.count ?? 1 }
  }
  // An open task shows no pin to its owner before a quote, nor to a worker who
  // has only been asked for one.
  if (
    party === 'owner' ||
    attention?.kind === ThreadAttentionKind.QuoteInvitation
  ) {
    return null
  }
  return { kind: 'myQuote' }
}
