'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Icon from '@/components/ui/AppIcon';
import BackButton from '@/components/ui/BackButton';
import type { BlogArticleListing } from '@/lib/supabase/blogClient';

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function readingTime(wordCount: number): string {
  const mins = Math.max(1, Math.ceil(wordCount / 250));
  return `${mins} min read`;
}

function KeywordBadge({ keyword, size = 'sm' }: { keyword: string; size?: 'sm' | 'xs' }) {
  if (!keyword) return null;
  const cls = size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs';
  return (
    <span className={`inline-flex items-center ${cls} rounded-full font-bold tracking-widest uppercase bg-gold-100 text-gold-700 border border-gold-200`}>
      {keyword}
    </span>
  );
}

function FeaturedHero({ article }: { article: BlogArticleListing }) {
  return (
    <Link
      href={`/blog/${article.slug}`}
      className="group relative flex flex-col lg:flex-row bg-white border border-navy-100 rounded-3xl overflow-hidden hover:shadow-2xl hover:border-gold-300 transition-all duration-500"
    >
      <div className="relative lg:w-[55%] h-64 sm:h-80 lg:h-auto overflow-hidden bg-navy-50 flex-shrink-0">
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-navy-800 to-navy-900 min-h-[280px]">
          <Icon name="ScaleIcon" size={64} className="text-gold-400/30" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-white/10 lg:to-white/20" />
        <div className="absolute top-4 left-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase bg-gold-500 text-white shadow-lg">
            <Icon name="StarIcon" size={10} /> Featured
          </span>
        </div>
      </div>

      <div className="flex flex-col justify-center gap-4 p-7 sm:p-10 lg:p-12 flex-1">
        <KeywordBadge keyword={article.target_keyword} />
        <h2
          className="font-display font-900 text-navy-900 leading-tight group-hover:text-gold-700 transition-colors"
          style={{ fontSize: 'clamp(1.4rem, 3vw, 2.2rem)', letterSpacing: '-0.02em' }}
        >
          {article.title}
        </h2>
        {article.excerpt && (
          <p className="text-navy-600 text-sm sm:text-base leading-relaxed line-clamp-3">{article.excerpt}</p>
        )}
        <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-navy-100">
          <span className="flex items-center gap-1.5 text-xs text-navy-600 font-600">
            <span className="w-6 h-6 rounded-full bg-navy-100 flex items-center justify-center">
              <Icon name="UserIcon" size={12} className="text-navy-500" />
            </span>
            CourtCraft Legal Team
          </span>
          {article.published_at && (
            <span className="flex items-center gap-1 text-xs text-navy-400">
              <Icon name="CalendarIcon" size={12} />
              {formatDate(article.published_at)}
            </span>
          )}
          {article.word_count > 0 && (
            <span className="flex items-center gap-1 text-xs text-navy-400">
              <Icon name="ClockIcon" size={12} />
              {readingTime(article.word_count)}
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-bold text-gold-600 group-hover:translate-x-1 transition-transform">
            Read Article <Icon name="ArrowRightIcon" size={14} />
          </span>
        </div>
      </div>
    </Link>
  );
}

function ArticleCard({ article }: { article: BlogArticleListing }) {
  return (
    <Link
      href={`/blog/${article.slug}`}
      className="group flex flex-col bg-white border border-navy-100 rounded-2xl overflow-hidden hover:shadow-xl hover:border-gold-300 transition-all duration-300 hover:-translate-y-0.5"
    >
      <div className="relative h-48 overflow-hidden bg-navy-50 flex-shrink-0">
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-navy-800 to-navy-900">
          <Icon name="ScaleIcon" size={40} className="text-gold-400/30" />
        </div>
        <div className="absolute top-3 left-3">
          <KeywordBadge keyword={article.target_keyword} size="xs" />
        </div>
      </div>

      <div className="flex flex-col gap-2.5 p-5 flex-1">
        <h3 className="font-display font-800 text-navy-900 text-base leading-snug group-hover:text-gold-700 transition-colors line-clamp-2">
          {article.title}
        </h3>
        {article.excerpt && (
          <p className="text-xs text-navy-500 leading-relaxed line-clamp-2 flex-1">{article.excerpt}</p>
        )}
        {article.secondary_keywords?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {article.secondary_keywords.slice(0, 3).map((kw) => (
              <span key={kw} className="text-[10px] px-1.5 py-0.5 rounded bg-navy-50 text-navy-500 font-600">
                {kw}
              </span>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2.5 mt-auto pt-3 border-t border-navy-50">
          {article.published_at && (
            <span className="flex items-center gap-1 text-[11px] text-navy-400">
              <Icon name="CalendarIcon" size={11} />
              {formatDate(article.published_at)}
            </span>
          )}
          {article.word_count > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-navy-400">
              <Icon name="ClockIcon" size={11} />
              {readingTime(article.word_count)}
            </span>
          )}
          <span className="ml-auto text-xs font-bold text-gold-600 group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
            Read <Icon name="ArrowRightIcon" size={11} />
          </span>
        </div>
      </div>
    </Link>
  );
}

function EmailSubscriptionBar() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) setSubmitted(true);
  };

  return (
    <section className="py-6 sm:py-8 px-4 sm:px-6 bg-navy-900">
      <div className="max-w-2xl mx-auto text-center">
        <div className="flex items-center justify-center gap-3 mb-3">
          <div className="w-6 h-px bg-gold-500" />
          <span className="text-gold-400 tracking-widest uppercase font-bold" style={{ fontSize: '9px' }}>Stay Informed</span>
          <div className="w-6 h-px bg-gold-500" />
        </div>
        <h2 className="font-display font-800 text-white mb-2" style={{ fontSize: 'clamp(1.1rem, 3vw, 1.6rem)' }}>
          Get the latest family court guidance
        </h2>
        <p className="text-white/50 text-sm mb-6 leading-relaxed">
          Practical articles, legal updates, and case preparation tips — delivered to your inbox.
        </p>
        {submitted ? (
          <div className="flex items-center justify-center gap-2 py-3 px-6 bg-gold-500/10 border border-gold-500/30 rounded-full text-gold-400 text-sm font-bold">
            <Icon name="CheckCircleIcon" size={18} />
            You&apos;re subscribed — thank you!
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
            <input
              type="email"
              required
              placeholder="Your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 px-4 py-3 rounded-full bg-white/10 border border-white/20 text-white placeholder-white/40 text-sm focus:outline-none focus:border-gold-400 transition-colors"
            />
            <button type="submit" className="btn-gold text-sm py-3 px-6 flex-shrink-0">Subscribe Free</button>
          </form>
        )}
        <p className="text-white/30 text-[11px] mt-3">No spam. Unsubscribe anytime.</p>
      </div>
    </section>
  );
}

const FALLBACK_CATEGORIES = ['All', 'Family Law', 'Child Arrangements', 'Financial Remedy', 'McKenzie Friend', 'Court Guides', 'Legal Rights'];

interface Props {
  articles: BlogArticleListing[];
}

export default function BlogListingClient({ articles }: Props) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');

  const keywords = Array.from(new Set(articles.map((a) => a.target_keyword).filter(Boolean)));
  const categories = keywords.length > 0 ? ['All', ...keywords] : FALLBACK_CATEGORIES;

  const filtered = articles.filter((a) => {
    const matchCat = activeCategory === 'All' || a.target_keyword === activeCategory;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      a.title?.toLowerCase().includes(q) ||
      a.excerpt?.toLowerCase().includes(q) ||
      a.target_keyword?.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const featured = filtered[0];
  const rest = filtered.slice(1);

  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />

      {/* Page Hero */}
      <section className="pt-24 sm:pt-28 lg:pt-32 pb-4 sm:pb-6 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="mb-4 sm:mb-6">
            <BackButton />
          </div>
          <div className="flex items-start justify-between gap-6 flex-col sm:flex-row sm:items-end">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-px bg-gold-500" />
                <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>
                  Legal Insights &amp; Guides
                </span>
              </div>
              <h1
                className="text-navy-900 font-display font-800 mb-3"
                style={{ fontSize: 'clamp(1.8rem, 6vw, 3.5rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}
              >
                The CourtCraft<br className="hidden sm:block" />
                <span className="shimmer-gold"> Blog.</span>
              </h1>
              <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-xl">
                Expert articles, practical guides, and legal insights for self-representing litigants navigating the family court system.
              </p>
            </div>
            {articles.length > 0 && (
              <div className="flex-shrink-0 text-right">
                <span className="text-3xl font-display font-900 text-navy-900">{articles.length}</span>
                <p className="text-xs text-navy-400 font-bold tracking-widest uppercase">Articles</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Sticky Filters */}
      <section className="sticky top-16 z-30 bg-white/95 backdrop-blur-md border-b border-navy-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0 flex-nowrap scrollbar-hide">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase transition-all ${
                  activeCategory === cat
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'bg-navy-50 text-navy-600 hover:bg-navy-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64 flex-shrink-0">
            <Icon name="MagnifyingGlassIcon" size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
            <input
              type="text"
              placeholder="Search articles…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-navy-200 rounded-full focus:outline-none focus:border-gold-400 bg-white text-navy-800 placeholder-navy-400"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600">
                <Icon name="XMarkIcon" size={14} />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {articles.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
            <div className="w-20 h-20 rounded-full bg-navy-50 flex items-center justify-center mb-6">
              <Icon name="NewspaperIcon" size={36} className="text-navy-300" />
            </div>
            <h3 className="text-xl font-display font-800 text-navy-900 mb-2">No articles yet</h3>
            <p className="text-sm text-navy-500 max-w-sm leading-relaxed">
              New articles are being published regularly. Check back soon for expert family law guidance.
            </p>
          </div>
        )}

        {articles.length > 0 && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
            <div className="w-20 h-20 rounded-full bg-navy-50 flex items-center justify-center mb-6">
              <Icon name="MagnifyingGlassIcon" size={36} className="text-navy-300" />
            </div>
            <h3 className="text-xl font-display font-800 text-navy-900 mb-2">No matching articles</h3>
            <p className="text-sm text-navy-500 max-w-sm leading-relaxed">
              Try adjusting your search or filter to find what you&apos;re looking for.
            </p>
            <button onClick={() => { setSearch(''); setActiveCategory('All'); }} className="mt-4 text-sm font-bold text-gold-600 hover:text-gold-700">
              Clear filters
            </button>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="flex flex-col gap-12">
            {featured && <FeaturedHero article={featured} />}

            {rest.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-5">
                  <p className="text-xs font-bold tracking-widest uppercase text-navy-400">
                    {rest.length} more article{rest.length !== 1 ? 's' : ''}
                  </p>
                  <div className="h-px flex-1 bg-navy-100 ml-4" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {rest.map((article) => (
                    <ArticleCard key={article.id} article={article} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <EmailSubscriptionBar />

      {/* Bottom CTA */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 bg-white border-t border-gray-100">
        <div className="max-w-3xl mx-auto text-center">
          <div className="flex items-center justify-center gap-3 mb-3 sm:mb-4">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>Personalised Support</span>
            <div className="w-8 h-px bg-gold-500" />
          </div>
          <h2 className="font-display font-800 text-navy-900 mb-3" style={{ fontSize: 'clamp(1.3rem, 3.5vw, 2rem)', lineHeight: '1.15' }}>
            Need personalised legal guidance?
          </h2>
          <p className="text-navy-600 text-sm sm:text-base mb-6 leading-relaxed max-w-lg mx-auto">
            Our AI Agent and McKenzie Friend support can help you prepare for your specific case — not just general advice.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/register" className="btn-gold text-sm py-3 px-6">Get Started</Link>
            <Link href="/mckenzie-friend" className="btn-outline text-sm py-3 px-6">McKenzie Friend Support</Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
