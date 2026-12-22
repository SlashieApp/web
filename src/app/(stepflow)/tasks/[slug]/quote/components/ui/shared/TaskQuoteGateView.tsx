'use client'

import type { ReactNode } from 'react'

import { BackToTaskLink } from '@/app/(stepflow)/BackToTaskLink'
import { useI11n } from '@/i18n/useI11n'
import { Button, FormStack, Link, StatusCard } from '@ui'

import bag from '../../../i11n.json'

type TaskQuoteGateViewProps = {
  title: string
  description: string
  /** What to do about it, or what it is about. */
  children: ReactNode
  /** The task. Shown as the way back above the title. */
  backHref?: string
  /**
   * Nothing to do here but go back (their own task, a closed one): Back to
   * task is the card's button, in place of the link above the title.
   */
  backOnly?: boolean
}

/**
 * A gate in front of the quote form (signed out, no worker profile, limit
 * reached, email to verify): the centred status card every gate uses (R6,
 * 448), on a page of its own. The way back to the task is the first line of
 * the card, left-aligned and 24 above the title, as it was above the form and
 * as the app has it. The card is the title, the description 8 under it, then
 * 24 to the first block; the summary card and the action are one form column,
 * 20 apart.
 *
 * It is also how the page says no: a task that takes no quotes from this
 * person says why, with the way back as its one button (`backOnly`), where it
 * used to send them back without a word.
 */
export function TaskQuoteGateView({
  title,
  description,
  children,
  backHref,
  backOnly = false,
}: TaskQuoteGateViewProps) {
  const backLabel = useI11n(bag).gate.backToTask
  return (
    <StatusCard
      fullPage
      title={title}
      body={description}
      actions={
        <FormStack>
          {children}
          {backHref && backOnly ? (
            <Button asChild w="full" size="form">
              <Link href={backHref} _hover={{ textDecoration: 'none' }}>
                {backLabel}
              </Link>
            </Button>
          ) : null}
        </FormStack>
      }
      back={
        backHref && !backOnly ? (
          <BackToTaskLink href={backHref} label={backLabel} />
        ) : undefined
      }
    />
  )
}
