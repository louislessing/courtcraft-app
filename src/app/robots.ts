/**
 * CourtCraft Advocate™ — Robots.txt
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 * Owner: CourtCraftAdvocate Ltd. Proprietary and confidential.
 * Anti-scraping and AI training opt-out directives.
 */

import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

  return {
    rules: [
      // Standard crawlers — allow public pages, block private/app areas
      {
        userAgent: '*',
        allow: [
          '/',
          '/about',
          '/pricing',
          '/features',
          '/templates',
          '/resources',
          '/contact',
          '/terms',
          '/privacy',
          '/disclaimer',
          '/dmca',
          '/mckenzie-friend',
        ],
        disallow: [
          '/api/',
          '/_next/',
          '/admin/',
          '/vault/',
          '/owner-vault/',
          '/settings/',
          '/profile/',
          '/onboarding/',
          '/payment/',
          '/subscription/',
          '/case-management/',
          '/case-intake/',
          '/document-builder/',
          '/court-filing-tracker/',
          '/dashboard/',
          '/register',
          '/sign-in',
          '/reset-password',
          '/auth/',
          '/demo/',
          '/homepage',
        ],
        crawlDelay: 10,
      },
      // Block AI training bots — CCBot (Common Crawl used by many LLMs)
      {
        userAgent: 'CCBot',
        disallow: ['/'],
      },
      // Block OpenAI GPTBot
      {
        userAgent: 'GPTBot',
        disallow: ['/'],
      },
      // Block Google's AI training crawler
      {
        userAgent: 'Google-Extended',
        disallow: ['/'],
      },
      // Block Anthropic's crawler
      {
        userAgent: 'anthropic-ai',
        disallow: ['/'],
      },
      // Block Cohere's crawler
      {
        userAgent: 'cohere-ai',
        disallow: ['/'],
      },
      // Block Perplexity
      {
        userAgent: 'PerplexityBot',
        disallow: ['/'],
      },
      // Block Meta AI crawler
      {
        userAgent: 'FacebookBot',
        disallow: ['/'],
      },
      // Block ByteDance/TikTok crawlers
      {
        userAgent: 'Bytespider',
        disallow: ['/'],
      },
      // Block generic scrapers
      {
        userAgent: 'SemrushBot',
        disallow: ['/'],
      },
      {
        userAgent: 'AhrefsBot',
        disallow: ['/'],
      },
      {
        userAgent: 'MJ12bot',
        disallow: ['/'],
      },
      {
        userAgent: 'DotBot',
        disallow: ['/'],
      },
      {
        userAgent: 'BLEXBot',
        disallow: ['/'],
      },
      {
        userAgent: 'DataForSeoBot',
        disallow: ['/'],
      },
      {
        userAgent: 'PetalBot',
        disallow: ['/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}