import type { Metadata, Viewport } from 'next'
import './globals.css'
import Script from 'next/script'

export const metadata: Metadata = {
  title: { default: 'Le Bassamba — Commandes', template: '%s · Le Bassamba' },
  description: 'Le Bassamba, restaurant camerounais à Paris 18e (41 bis rue Championnet). Commandez en ligne et récupérez votre plat chaud.',
  manifest: '/manifest.json',
  applicationName: 'RestoCMD',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Bassamba' },
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192' }], apple: '/icon-192.png' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#0A0A0B',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        {children}
        <Script id="sw" strategy="afterInteractive">{`
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch(function(){})
          }
        `}</Script>
      </body>
    </html>
  )
}
