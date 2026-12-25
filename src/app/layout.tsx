import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { getRequestLocale } from '@/i18n/getRequestLocale'
import { loadPageI11n, metadataFromI11n } from '@/i18n/loadPageI11n'
import { htmlLang } from '@/i18n/locales'
import { BRAND_PRIMARY } from '@/theme/brand'
import { MARKETING_HOME } from '@/utils/appRoutes'
import messages from './(marketing)/i11n.json'
import { Providers } from './providers'

// The variables go on <html>, not <body>: Chakra resolves its font tokens
// (`--chakra-fonts-body`, `-heading`, `-display`, `-mono`) on <html> (FE-468).
const geist = Geist({
  variable: '--font-geist',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

/**
 * What a link shows when its page sets nothing of its own (the 404 page): the
 * home page's card. No canonical, because such a page is not the home page.
 */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale()
  const { title, description, openGraph, twitter } = metadataFromI11n(
    loadPageI11n(messages, locale).landing.metadata,
    { locale, path: MARKETING_HOME },
  )
  return {
    // Absolute base for canonical and share-picture URLs.
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ||
        'https://www.slashie.app',
    ),
    title,
    description,
    openGraph,
    twitter,
  }
}

// App Router requires themeColor in the viewport export (a metadata-export
// themeColor is warned about and silently dropped by Next 15+).
//
// The page draws to the screen's edges (`viewportFit`), and what sits on an edge
// keeps clear of the notch and the home bar itself (`theme/safeArea`). Chrome
// on Android makes the page shorter for its keyboard (`interactiveWidget`), so
// a pinned button stays above it; an iPhone needs `watchKeyboard`.
export const viewport: Viewport = {
  themeColor: BRAND_PRIMARY,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const locale = await getRequestLocale()

  return (
    <html
      lang={htmlLang(locale)}
      className={`${geist.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
