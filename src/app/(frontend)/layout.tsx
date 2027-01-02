import React from 'react'
import type { Metadata } from 'next'
import Script from 'next/script'
import { BodyCustomCode, renderHeadCustomCode } from '@/lib/make-custom-code'
import { makeSiteSettings, sanitizeHtmlAttribute } from '@/lib/make-site-settings'
import './styles.css'
import { SkipLink } from './Language'

const title = 'VyapaarSetu — Business Bridge for any business'
const description =
  'VyapaarSetu means Business Bridge. Your personal AI agent team connects supply and demand, finds customers, suppliers and partners, and does almost all the business work with your approval.'
const favicon = makeSiteSettings.icons?.icon ?? '/favicon.svg'
// Versioned filename busts WhatsApp/social caches that pinned the old team.webp preview.
const socialImage = '/og-vyapaarsetu-business-bridge-v2.jpg?v=20270102'
const googleAnalyticsId = sanitizeHtmlAttribute(makeSiteSettings.analytics?.googleAnalyticsId)

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://vyapaarsetu-ai.vercel.app'),
  title,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: '/' },
  icons: favicon ? { icon: favicon } : undefined,
  openGraph: {
    title,
    description,
    url: '/',
    siteName: 'VyapaarSetu',
    type: 'website',
    images: [
      {
        url: socialImage,
        width: 1200,
        height: 630,
        type: 'image/jpeg',
        alt: 'VyapaarSetu Business Bridge voyage hero with Echo, Pico, Kito, Moss, Aster and Tally',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [socialImage],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const language = sanitizeHtmlAttribute(makeSiteSettings.language) || 'en'
  const addBypassLinks = true
  const customScripts = makeSiteSettings.customScripts

  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#fff7ea" />
        <link rel="preload" as="image" href="/voyage.webp" fetchPriority="high" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{const m=localStorage.getItem("vs-mode");document.documentElement.dataset.mode=m==="night"||m==="winter"&&["/preview","/dashboard"].includes(location.pathname)?m:"day"}catch{}`,
          }}
        />
        {renderHeadCustomCode(customScripts?.headStart, 'head-start')}
        {renderHeadCustomCode(customScripts?.headEnd, 'head-end')}
      </head>
      <body className="min-h-screen antialiased">
        <BodyCustomCode html={customScripts?.bodyStart} />
        {addBypassLinks && <SkipLink />}
        <div id="root" tabIndex={-1}>
          {children}
        </div>
        {googleAnalyticsId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`}
              strategy="afterInteractive"
            />
            <Script id="figma-google-analytics" strategy="afterInteractive">
              {`
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(googleAnalyticsId)});
`}
            </Script>
          </>
        )}
        <BodyCustomCode html={customScripts?.bodyEnd} />
      </body>
    </html>
  )
}
