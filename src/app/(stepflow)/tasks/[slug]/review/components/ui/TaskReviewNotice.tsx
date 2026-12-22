'use client'

import type { ReactNode } from 'react'

import { BackToTaskLink } from '@/app/(stepflow)/BackToTaskLink'
import { useI11n } from '@/i18n/useI11n'
import { Button, FormStack, Link, StatusCard } from '@ui'

import bag from '../../i11n.json'

/**
 * The review page when there is no form to fill in: a centred status card that
 * says why, like the quote page's. Back to task is its one button, unless there
 * is something to do first (`action`), when it is the link above the title.
 */
export function TaskReviewNotice({
  title,
  body,
  backHref,
  action,
  children,
}: {
  title: string
  /** Optional: a suspension's reason says it all in the title. */
  body?: string
  backHref: string
  action?: ReactNode
  /** What the card is about, above the button. */
  children?: ReactNode
}) {
  const { backToTask } = useI11n(bag).gate
  return (
    <StatusCard
      fullPage
      title={title}
      body={body}
      back={
        action ? (
          <BackToTaskLink href={backHref} label={backToTask} />
        ) : undefined
      }
      actions={
        <FormStack>
          {children}
          {action ?? (
            <Button asChild w="full" size="form">
              <Link href={backHref} _hover={{ textDecoration: 'none' }}>
                {backToTask}
              </Link>
            </Button>
          )}
        </FormStack>
      }
    />
  )
}
