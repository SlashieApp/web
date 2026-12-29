'use client'

import NextLink from 'next/link'

import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { useI11n } from '@/i18n/useI11n'
import { APP_HOME, MARKETING_HOME } from '@/utils/appRoutes'
import { Button } from '@ui'

import { StatusScreen } from './StatusScreen'
import bag from './i11n.json'

/** The branded 404, in the language of the address. */
export function NotFoundScreen() {
  const t = useI11n(bag)
  const href = useLocalizedHref()

  return (
    <StatusScreen
      code={t.notFoundCode}
      title={t.notFoundTitle}
      body={t.notFoundBody}
      actions={
        <>
          <Button asChild variant="primary">
            <NextLink href={href(APP_HOME)}>{t.search}</NextLink>
          </Button>
          <Button asChild variant="ghost">
            <NextLink href={href(MARKETING_HOME)}>{t.home}</NextLink>
          </Button>
        </>
      }
    />
  )
}
