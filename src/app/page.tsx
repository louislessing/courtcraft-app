import React from 'react';
import type { Metadata } from 'next';
import Header from '@/components/Header';
import HeroSection from './homepage/components/HeroSection';
import HomepageSections from './homepage/components/HomepageSections';

export const metadata: Metadata = {
  title: 'CourtCraft Advocate — Take Control of Your Legal Journey',
  description: 'Professional McKenzie Friend support tools for UK family court self-representation. AI legal assistant, document builder & case management for £45/month.',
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
};

export default function RootPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'CourtCraft Advocate — Take Control of Your Legal Journey',
            description: 'Professional McKenzie Friend support tools for UK family court self-representation. AI legal assistant, document builder & case management for £45/month.',
            url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            image: {
              '@type': 'ImageObject',
              url: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/assets/images/image-1781269000649.png`,
              width: 1200,
              height: 630,
            },
            isPartOf: {
              '@type': 'WebSite',
              name: 'CourtCraft Advocate',
              url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            },
          }),
        }}
      />
      <main className="min-h-screen bg-white overflow-x-hidden">
        <Header />
        <HeroSection />
        <HomepageSections />
      </main>
    </>
  );
}
