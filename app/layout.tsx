import type { Metadata, Viewport } from 'next'
import { Bowlby_One, Sofia_Sans, Sofia_Sans_Extra_Condensed } from 'next/font/google'
import { connection } from 'next/server'
import './globals.css'
import { ServiceWorker } from '@/components/ServiceWorker'

// Polices hébergées par le site lui-même : aucun appel à Google depuis le navigateur du client.
const enseigne = Bowlby_One({ weight: '400', subsets: ['latin'], variable: '--police-enseigne', display: 'swap' })
const texte = Sofia_Sans({ subsets: ['latin', 'latin-ext'], variable: '--police-texte', display: 'swap' })
const chiffres = Sofia_Sans_Extra_Condensed({ weight: ['800'], subsets: ['latin', 'latin-ext'], variable: '--police-chiffres', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL('https://restocmd.vercel.app'),
  title: { default: 'Le Bassamba, cuisine camerounaise à Paris 18e', template: '%s | Le Bassamba' },
  description: 'Ndolé, bongo, kondré, poisson braisé. Commandez en ligne au Bassamba, 41 bis rue Championnet, Paris 18e, et réglez sur place.',
  manifest: '/manifest.json',
  applicationName: 'Le Bassamba',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Bassamba' },
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192' }], apple: '/icon-192.png' },
  openGraph: { title: 'Le Bassamba', description: 'Cuisine camerounaise, 41 bis rue Championnet, Paris 18e.', locale: 'fr_FR', type: 'website', images: ['/partage.jpg'] },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#C8170D',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Rendu à la demande : chaque page reçoit un jeton de sécurité (nonce) unique, voir proxy.ts
  await connection()
  return (
    <html lang="fr" className={`${enseigne.variable} ${texte.variable} ${chiffres.variable}`}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  )
}
