import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { HTML_LANG_SCRIPT } from '@/i18n/htmlLangScript'
import { DEFAULT_LOCALE, htmlLang } from '@/i18n/locales'
import { BRAND_PRIMARY } from '@/theme/brand'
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

// Absolute base for canonical and share-picture URLs. A page with no words of
// its own is the 404 page, and `not-found.tsx` has them.
export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ||
      'https://www.slashie.app',
  ),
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

/**
 * Around every page, so it must read nothing from the request (no `headers()`,
 * no `cookies()`, no `getRequestLocale`): that makes every page render again
 * for every visitor, which ran the Worker out of CPU time (web#888).
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang={htmlLang(DEFAULT_LOCALE)}
      className={`${geist.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, and it has to run before the page is drawn.
          dangerouslySetInnerHTML={{ __html: HTML_LANG_SCRIPT }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
