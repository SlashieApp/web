'use client'

import { LuArrowLeft } from 'react-icons/lu'

import { Link } from '@ui'

/**
 * The way back to the task, above the title of a card that asks for something
 * first (log in, verify an email, try again). A card with nothing to do but go
 * back makes it the button instead.
 */
export function BackToTaskLink({
  href,
  label,
}: { href: string; label: string }) {
  return (
    <Link
      href={href}
      fontSize="sm"
      fontWeight={500}
      color="text.link"
      display="inline-flex"
      alignItems="center"
      gap={1}
      _hover={{ textDecoration: 'none', color: 'text.link' }}
    >
      <LuArrowLeft size={16} aria-hidden />
      {label}
    </Link>
  )
}
