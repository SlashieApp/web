'use client'

import NextLink from 'next/link'
import type { ComponentProps } from 'react'

import { useHasAuthSession } from '@/app/helpers/useHasAuthSession'

import type { LandingCtaLinks } from './landingCtaPath'

/**
 * A landing call to action's link. The page is made once for everyone, so its
 * HTML has the guest's link, and a visitor with a session gets theirs as soon
 * as the page is live.
 */
export function LandingCtaLink({
  href,
  signedInHref = href,
  ...rest
}: Omit<ComponentProps<typeof NextLink>, 'href'> & LandingCtaLinks) {
  const hasSession = useHasAuthSession()
  return <NextLink {...rest} href={hasSession ? signedInHref : href} />
}
