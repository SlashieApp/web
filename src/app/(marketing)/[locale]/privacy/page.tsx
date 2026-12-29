import { LegalPageLayout } from '@/app/(marketing)/components/layout/LegalPageLayout'
import { loadPageI11n, metadataFromI11n } from '@/i18n/loadPageI11n'
import { type LocaleParams, localeFromParams } from '@/i18n/localeParams'
import { Footer } from '@/ui'

import messages from './i11n.json'

export async function generateMetadata({ params }: LocaleParams) {
  const locale = await localeFromParams(params)
  const copy = loadPageI11n(messages, locale)

  return metadataFromI11n(copy.metadata, { locale, path: '/privacy' })
}

export default async function PrivacyPage({ params }: LocaleParams) {
  const locale = await localeFromParams(params)
  const copy = loadPageI11n(messages, locale)

  return (
    <>
      <LegalPageLayout document={copy} />
      <Footer variant="minimal" />
    </>
  )
}
