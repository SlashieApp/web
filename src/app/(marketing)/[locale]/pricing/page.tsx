import { landingCtaLinks } from '@/app/(marketing)/components/ui/landing/sections/landingCtaPath'
import marketingMessages from '@/app/(marketing)/i11n.json'
import { loadPageI11n, metadataFromI11n } from '@/i18n/loadPageI11n'
import { type LocaleParams, localeFromParams } from '@/i18n/localeParams'
import { Footer } from '@ui'

import { PricingPageView } from './components/PricingPageView'
import { PricingViewCapture } from './components/analytics/PricingViewCapture'
import { getPricingForPage } from './helpers/getPricingForPage'
import messages from './i11n.json'

export async function generateMetadata({ params }: LocaleParams) {
  const locale = await localeFromParams(params)
  const copy = loadPageI11n(messages, locale)

  return metadataFromI11n(copy.metadata, { locale, path: '/pricing' })
}

/**
 * /pricing, redesigned to match Home (FE-552): Home's hero with the plans in
 * it, how quotes are counted (three cells with live snippets), the questions
 * and Home's closing band, in the marketing frame. The footer is its own band
 * under the frame. The demo tasks and the closing band's copy are Home's own
 * strings (`(marketing)/i11n.json`).
 */
export default async function PricingPage({ params }: LocaleParams) {
  const locale = await localeFromParams(params)
  const copy = loadPageI11n(messages, locale)
  const marketing = loadPageI11n(marketingMessages, locale)
  const { pricing } = await getPricingForPage()
  const ctas = marketing.common.ctas

  return (
    <>
      <PricingPageView
        pricing={pricing}
        copy={copy}
        phone={marketing.landing.phone}
        finalCta={{
          copy: marketing.landing.finalCta,
          primary: {
            label: ctas.postTask,
            ...landingCtaLinks(locale, '/tasks/create'),
          },
          secondary: {
            label: ctas.becomeWorker,
            ...landingCtaLinks(locale, '/worker/setup'),
          },
        }}
      />
      <Footer />
      <PricingViewCapture />
    </>
  )
}
