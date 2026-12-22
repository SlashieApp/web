import type { MetadataRoute } from 'next'

import { BRAND_PRIMARY } from '@/theme/brand'

/**
 * The name and icon a phone uses when someone adds Slashie to their home
 * screen. It opens in the browser, like any other link.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Slashie',
    short_name: 'Slashie',
    start_url: '/',
    display: 'browser',
    theme_color: BRAND_PRIMARY,
    background_color: '#FFFFFF',
    icons: [
      { src: '/images/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/images/app-icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
