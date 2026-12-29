import type { Metadata } from 'next'

import { getRequestLocale } from '@/i18n/getRequestLocale'
import { loadPageI11n, metadataFromI11n } from '@/i18n/loadPageI11n'
import { MARKETING_HOME } from '@/utils/appRoutes'

import marketingMessages from './(marketing)/i11n.json'
import { NotFoundScreen } from './NotFoundScreen'

/**
 * A wrong or old link still gets shared, and shows the home page's card. No
 * canonical, because this is not the home page (FE-677).
 */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale()
  const { title, description, openGraph, twitter } = metadataFromI11n(
    loadPageI11n(marketingMessages, locale).landing.metadata,
    { locale, path: MARKETING_HOME },
  )
  return { title, description, openGraph, twitter }
}

/**
 * Any unknown URL (FE-72: replaces Next's unbranded default 404). Next renders
 * this along with every page, so like the root layout it reads nothing from
 * the request (web#888); the metadata above is only for a real 404.
 */
export default function NotFound() {
  return <NotFoundScreen />
}
