import React from 'react';
import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import '../styles/tailwind.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { ActiveCaseProvider } from '@/contexts/ActiveCaseContext';
import GoogleAnalytics from '@/components/GoogleAnalytics';
import SuppressAuthErrors from '@/components/SuppressAuthErrors';
import { Toaster } from 'react-hot-toast';

/**
 * CourtCraft Advocate™ — Root Layout
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 * Owner: CourtCraftAdvocate Ltd. Proprietary and confidential.
 */

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: 'CourtCraft Advocate — Take Control of Your Legal Journey',
  description: 'Professional McKenzie Friend support tools for UK family court self-representation. AI legal assistant, document builder & case management for £45/month.',
  icons: {
    icon: [
      { url: '/favicon.ico', type: 'image/x-icon' }
    ],
  },
  alternates: {
    canonical: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  },
  openGraph: {
    title: 'CourtCraft Advocate — Legal Self-Advocacy Platform',
    description: 'Prepare. Represent. Prevail.™ Professional family court tools for £45/month.',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    type: 'website',
    images: [
      {
        url: '/assets/images/image-1781269000649.png',
        width: 1200,
        height: 630,
        alt: 'CourtCraft Advocate — AI-powered legal guidance platform for UK family court self-representation',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CourtCraft Advocate — Legal Self-Advocacy Platform',
    description: 'Prepare. Represent. Prevail.™ Professional family court tools for £45/month.',
    images: ['/assets/images/image-1781269000649.png'],
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
    },
  },
  other: {
    'copyright': '© 2024–2026 CourtCraft Advocate Ltd. All rights reserved.',
    'author': 'CourtCraftAdvocate Ltd.',
    'owner': 'CourtCraftAdvocate Ltd.',
    'trademark': 'CourtCraft Advocate™, Prepare. Represent. Prevail.™ are trade marks of CourtCraft Advocate Ltd.',
    'rights': 'All intellectual property, branding, software, content, and trade marks are the exclusive property of CourtCraftAdvocate Ltd.',
    // Anti-scraping directives
    'robots': 'noodp, noydir',
    'revisit-after': '7 days',
    // AI training opt-out
    'CCBot': 'noindex, nofollow',
    'GPTBot': 'noindex, nofollow',
    'Google-Extended': 'noindex, nofollow',
    'anthropic-ai': 'noindex, nofollow',
    'cohere-ai': 'noindex, nofollow',
    'PerplexityBot': 'noindex, nofollow',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host
    : null;

  return (
    <html lang="en">
      <head>
        {/* Preconnect to critical third-party origins to reduce DNS + TLS handshake latency */}
        {supabaseHost && <link rel="preconnect" href={`https://${supabaseHost}`} />}
        <link rel="preconnect" href="https://js.stripe.com" />
        <link rel="dns-prefetch" href="https://img.rocket.new" />
        {/* JSON-LD Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'CourtCraft Advocate',
              legalName: 'CourtCraft Advocate Ltd',
              url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
              logo: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/assets/images/image-1781269000649.png`,
              description: 'Professional McKenzie Friend support tools for UK family court self-representation',
              founder: {
                '@type': 'Person',
                name: 'CourtCraftAdvocate Ltd.',
                jobTitle: 'Founder & Owner',
              },
              copyrightHolder: {
                '@type': 'Person',
                name: 'CourtCraftAdvocate Ltd.',
              },
              copyrightYear: '2024',
              contactPoint: {
                '@type': 'ContactPoint',
                contactType: 'Customer Support',
                email: 'support@courtcraftadvocate.com',
              },
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: 'CourtCraft Advocate',
              url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
              applicationCategory: 'LegalApplication',
              description: 'AI-powered legal guidance platform for UK family court self-representation',
              author: {
                '@type': 'Person',
                name: 'CourtCraftAdvocate Ltd.',
              },
              copyrightHolder: {
                '@type': 'Person',
                name: 'CourtCraftAdvocate Ltd.',
              },
              copyrightYear: '2024',
              offers: {
                '@type': 'Offer',
                price: '45',
                priceCurrency: 'GBP',
                description: 'Monthly subscription',
              },
            }),
          }}
        />
        <script src="/sw-unregister.js" defer />

        <script type="module" async src="https://static.rocket.new/rocket-web.js?_cfg=https%3A%2F%2Fcourtcraft5759back.builtwithrocket.new&_be=https%3A%2F%2Fappanalytics.rocket.new&_v=0.1.21" />
        <script type="module" defer src="https://static.rocket.new/rocket-shot.js?v=0.0.3" /></head>
      <body>
        <Suspense fallback={null}>
          <GoogleAnalytics />
        </Suspense>
        <Toaster position="top-right" />
        <AuthProvider>
          <SuppressAuthErrors />
          <ActiveCaseProvider>
            {children}
          </ActiveCaseProvider>
        </AuthProvider>
      </body>
    </html>
  );
}