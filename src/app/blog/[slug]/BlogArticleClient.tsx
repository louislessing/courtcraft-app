'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Icon from '@/components/ui/AppIcon';
import type { BlogArticle, BlogArticleListing } from '@/lib/supabase/blogClient';

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function readingTime(wordCount: number): string {
  const mins = Math.max(1, Math.ceil(wordCount / 250));
  return `${mins} min read`;
}

function SocialShareButtons({ title, url }: { title: string; url: string }) {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const [copied, setCopied] = useState(false);

  const shares = [
    {
      label: 'Twitter / X',
      icon: 'XMarkIcon',
      href: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
      color: 'hover:bg-black hover:text-white hover:border-black',
    },
    {
      label: 'LinkedIn',
      icon: 'BriefcaseIcon',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      color: 'hover:bg-blue-700 hover:text-white hover:border-blue-700',
    },
    {
      label: 'Facebook',
      icon: 'UserGroupIcon',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      color: 'hover:bg-blue-600 hover:text-white hover:border-blue-600',
    },
    {
      label: 'WhatsApp',
      icon: 'ChatBubbleLeftRightIcon',
      href: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`,
      color: 'hover:bg-green-500 hover:text-white hover:border-green-500',
    },
  ];

  const copyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs font-bold tracking-widest uppercase text-navy-400">Share this article</p>
      <div className="flex flex-wrap gap-2">
        {shares.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Share on ${s.label}`}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-full border border-navy-200 text-navy-500 text-xs font-bold transition-all ${s.color}`}
          >
            <Icon name={s.icon as any} size={13} />
            {s.label}
          </a>
        ))}
        <button
          onClick={copyLink}
          className="flex items-center gap-1.5 px-3 py-2 rounded-full border border-navy-200 text-navy-500 text-xs font-bold transition-all hover:bg-navy-900 hover:text-white hover:border-navy-900"
        >
          <Icon name={copied ? 'CheckIcon' : 'LinkIcon'} size={13} />
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>
    </div>
  );
}

function RelatedArticleCard({ article }: { article: BlogArticleListing }) {
  return (
    <Link
      href={`/blog/${article.slug}`}
      className="group flex gap-4 p-4 bg-white border border-navy-100 rounded-xl hover:border-gold-300 hover:shadow-md transition-all duration-300"
    >
      <div className="w-20 h-16 flex-shrink-0 rounded-lg overflow-hidden bg-navy-50">
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-navy-800 to-navy-900">
          <Icon name="ScaleIcon" size={20} className="text-gold-400/40" />
        </div>
      </div>
      <div className="flex flex-col justify-center gap-1 min-w-0">
        <h4 className="text-sm font-display font-800 text-navy-900 leading-snug group-hover:text-gold-700 transition-colors line-clamp-2">
          {article.title}
        </h4>
        <div className="flex items-center gap-2 text-[11px] text-navy-400">
          {article.word_count > 0 && (
            <span className="flex items-center gap-0.5"><Icon name="ClockIcon" size={10} />{readingTime(article.word_count)}</span>
          )}
          {article.published_at && <span>{formatDate(article.published_at)}</span>}
        </div>
      </div>
    </Link>
  );
}

interface Props {
  article: BlogArticle;
  relatedArticles: BlogArticleListing[];
}

export default function BlogArticleClient({ article, relatedArticles }: Props) {
  const [pageUrl, setPageUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') setPageUrl(window.location.href);
  }, []);

  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />

      {/* Hero */}
      <div className="pt-20 sm:pt-24">
        <div className="h-32 sm:h-40 bg-gradient-to-br from-navy-900 to-navy-700" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="flex flex-col lg:flex-row gap-10 lg:gap-14">

          {/* Main article column */}
          <article className="flex-1 min-w-0">
            {/* Meta card */}
            <div className="-mt-8 sm:-mt-12 relative z-10 bg-white rounded-2xl shadow-xl border border-navy-100 p-6 sm:p-8 mb-8">
              <nav className="flex items-center gap-1.5 text-xs text-navy-400 mb-4 flex-wrap">
                <Link href="/" className="hover:text-gold-600 transition-colors font-bold">Home</Link>
                <Icon name="ChevronRightIcon" size={10} />
                <Link href="/blog" className="hover:text-gold-600 transition-colors font-bold">Blog</Link>
                <Icon name="ChevronRightIcon" size={10} />
                <span className="text-navy-500 font-bold">{article.target_keyword}</span>
              </nav>

              <div className="mb-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold tracking-widest uppercase bg-gold-100 text-gold-700 border border-gold-200">
                  {article.target_keyword}
                </span>
                {article.secondary_keywords?.slice(0, 3).map((kw) => (
                  <span key={kw} className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-600 bg-navy-50 text-navy-500 border border-navy-100">
                    {kw}
                  </span>
                ))}
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-900 text-navy-900 leading-tight mb-4" style={{ letterSpacing: '-0.02em' }}>
                {article.title}
              </h1>

              {article.excerpt && (
                <p className="text-navy-600 text-sm sm:text-base leading-relaxed mb-4">{article.excerpt}</p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-navy-500 border-t border-navy-100 pt-4">
                <span className="flex items-center gap-1.5 font-600">
                  <span className="w-6 h-6 rounded-full bg-navy-100 flex items-center justify-center">
                    <Icon name="UserIcon" size={12} className="text-navy-500" />
                  </span>
                  CourtCraft Legal Team
                </span>
                {article.published_at && (
                  <span className="flex items-center gap-1.5">
                    <Icon name="CalendarIcon" size={13} className="text-navy-400" />
                    {formatDate(article.published_at)}
                  </span>
                )}
                {article.word_count > 0 && (
                  <span className="flex items-center gap-1.5">
                    <Icon name="ClockIcon" size={13} className="text-navy-400" />
                    {readingTime(article.word_count)}
                  </span>
                )}
              </div>
            </div>

            {/* Article Body - rendered from HTML content */}
            {article.content ? (
              <div
                className="prose-article text-navy-700 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: article.content }}
              />
            ) : (
              <div className="flex flex-col items-center py-12 text-center">
                <Icon name="DocumentTextIcon" size={32} className="text-navy-300 mb-3" />
                <p className="text-sm text-navy-400">This article has no content yet.</p>
              </div>
            )}

            {/* Social share */}
            <div className="mt-10 pt-8 border-t border-navy-100">
              <SocialShareButtons
                title={article.title}
                url={pageUrl || `https://courtcraftadvocate.com/blog/${article.slug}`}
              />
            </div>

            {/* CTA block */}
            <div className="mt-10 p-7 sm:p-9 bg-navy-900 rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-40 h-40 bg-gold-500/5 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-5 h-px bg-gold-500" />
                  <span className="text-gold-400 tracking-widest uppercase font-bold" style={{ fontSize: '9px' }}>Need Help?</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-display font-800 text-white mb-2 leading-tight">
                  Need help with your specific case?
                </h3>
                <p className="text-white/60 text-sm mb-6 leading-relaxed max-w-lg">
                  CourtCraft Advocate gives you AI-powered guidance, document tools, and McKenzie Friend support tailored to your situation — not just general articles.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Link href="/register" className="btn-gold text-sm py-2.5 px-5">Get Started</Link>
                  <Link href="/blog" className="btn-outline text-sm py-2.5 px-5 text-white border-white/20 hover:border-gold-500 hover:text-gold-400">
                    &larr; More Articles
                  </Link>
                </div>
              </div>
            </div>
          </article>

          {/* Sidebar */}
          <aside className="lg:w-72 xl:w-80 flex-shrink-0">
            <div className="sticky top-24 flex flex-col gap-6">
              {relatedArticles.length > 0 && (
                <div className="bg-white border border-navy-100 rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-4 h-px bg-gold-500" />
                    <h3 className="text-xs font-bold tracking-widest uppercase text-navy-500">More Articles</h3>
                  </div>
                  <div className="flex flex-col gap-3">
                    {relatedArticles.map((related) => (
                      <RelatedArticleCard key={related.id} article={related} />
                    ))}
                  </div>
                  <Link
                    href="/blog"
                    className="mt-4 flex items-center justify-center gap-1.5 text-xs font-bold text-gold-600 hover:text-gold-700 transition-colors pt-3 border-t border-navy-100"
                  >
                    View all articles <Icon name="ArrowRightIcon" size={12} />
                  </Link>
                </div>
              )}

              <div className="bg-navy-50 border border-navy-100 rounded-2xl p-5 text-center">
                <div className="w-10 h-10 rounded-full bg-gold-100 flex items-center justify-center mx-auto mb-3">
                  <Icon name="ScaleIcon" size={20} className="text-gold-600" />
                </div>
                <h4 className="font-display font-800 text-navy-900 text-sm mb-1.5 leading-snug">
                  Preparing for family court?
                </h4>
                <p className="text-xs text-navy-500 leading-relaxed mb-4">
                  Get full access to every CourtCraft tool — AI agent, document builder, and more.
                </p>
                <Link href="/register" className="btn-gold text-xs py-2.5 px-4 w-full text-center block">Get Started</Link>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <Footer />
    </main>
  );
}
