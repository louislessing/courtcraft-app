'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';
import Icon from '@/components/ui/AppIcon';

const documentTemplates = [
  {
    id: 'position-statement',
    title: 'Position Statement',
    description: 'Set out your position on the issues before the court clearly and concisely. Used at every hearing to inform the judge of your case.',
    icon: 'DocumentTextIcon',
    category: 'Court Documents',
    pages: '3–5 pages',
    popular: true,
    downloadUrl: '/templates/position-statement.txt',
  },
  {
    id: 'chronology',
    title: 'Chronology of Events',
    description: 'A chronological account of all relevant events in your case. Essential for complex proceedings with a long history.',
    icon: 'ClockIcon',
    category: 'Court Documents',
    pages: '2–4 pages',
    popular: true,
    downloadUrl: '/templates/chronology.txt',
  },
  {
    id: 'witness-statement',
    title: 'Witness Statement',
    description: 'A formal statement of evidence with statement of truth. Required for most contested hearings in the family court.',
    icon: 'UserIcon',
    category: 'Court Documents',
    pages: '4–8 pages',
    popular: false,
    downloadUrl: '/templates/witness-statement.txt',
  },
  {
    id: 'evidence-bundle',
    title: 'Evidence Bundle Index',
    description: 'Organised index of all documentary evidence with tab references. Required under PD27A for all hearings.',
    icon: 'FolderOpenIcon',
    category: 'Evidence',
    pages: '1–2 pages',
    popular: false,
    downloadUrl: '/templates/evidence-bundle-index.txt',
  },
  {
    id: 'c100',
    title: 'C100 Application Guide',
    description: 'Step-by-step guidance for completing the C100 application for child arrangements, prohibited steps, or specific issue orders.',
    icon: 'DocumentCheckIcon',
    category: 'Court Forms',
    pages: 'Guidance Notes',
    popular: true,
    downloadUrl: '/templates/c100-guide.txt',
  },
  {
    id: 'c7',
    title: 'C7 Response Guide',
    description: 'Guidance for completing the C7 response to an application about a child. Includes tips on what to include.',
    icon: 'DocumentCheckIcon',
    category: 'Court Forms',
    pages: 'Guidance Notes',
    popular: false,
    downloadUrl: '/templates/c7-guide.txt',
  },
  {
    id: 'financial-statement',
    title: 'Form E Preparation Guide',
    description: 'Comprehensive guidance for completing the Form E financial statement for financial remedy proceedings.',
    icon: 'BanknotesIcon',
    category: 'Financial',
    pages: 'Guidance Notes',
    popular: false,
    downloadUrl: '/templates/form-e-guide.txt',
  },
  {
    id: 'scott-schedule',
    title: 'Scott Schedule',
    description: 'Schedule of allegations with responses for fact-finding hearings. Used in domestic abuse and serious allegation cases.',
    icon: 'TableCellsIcon',
    category: 'Specialist',
    pages: '2–6 pages',
    popular: false,
    downloadUrl: '/templates/scott-schedule.txt',
  },
  {
    id: 'skeleton-argument',
    title: 'Skeleton Argument',
    description: 'A concise summary of your legal arguments for the court. Required under PD27A for most substantive hearings.',
    icon: 'DocumentMagnifyingGlassIcon',
    category: 'Court Documents',
    pages: '2–4 pages',
    popular: false,
    downloadUrl: '/templates/skeleton-argument.txt',
  },
  {
    id: 'letter-before-action',
    title: 'Letter Before Action',
    description: 'A formal letter to the other party before making a court application. Demonstrates you attempted resolution first.',
    icon: 'EnvelopeIcon',
    category: 'Correspondence',
    pages: '1–2 pages',
    popular: false,
    downloadUrl: '/templates/letter-before-action.txt',
  },
];

const categories = ['All', 'Court Documents', 'Court Forms', 'Evidence', 'Financial', 'Specialist', 'Correspondence'];

interface EmailGateModalProps {
  template: typeof documentTemplates[0] | null;
  onClose: () => void;
}

function EmailGateModal({ template, onClose }: EmailGateModalProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      // Send lead capture email via existing contact-request endpoint
      await fetch('/api/contact-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Template Download',
          email: email.trim(),
          message: `Template download request: ${template?.title}. Please send the 7-day email sequence.`,
        }),
      });
      setUnlocked(true);
    } catch {
      // Still unlock even if email fails — don't block the download
      setUnlocked(true);
    } finally {
      setSubmitting(false);
    }
  };

  if (!template) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(10,20,40,0.75)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden"
        style={{ background: '#fff', border: '1px solid rgba(26,53,96,0.15)', boxShadow: '0 24px 80px rgba(10,20,40,0.3)' }}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4" style={{ background: '#0f1f3d' }}>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
          >
            <Icon name="XMarkIcon" size={16} />
          </button>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-gold-500/20 flex items-center justify-center flex-shrink-0">
              <Icon name={template.icon as any} size={20} className="text-gold-400" />
            </div>
            <div>
              <p className="label-tag text-gold-500 mb-0.5" style={{ fontSize: '9px' }}>FREE DOWNLOAD</p>
              <h3 className="font-display font-800 text-white text-base leading-tight">{template.title}</h3>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          {unlocked ? (
            <div className="flex flex-col items-center text-center gap-4 py-2">
              <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center">
                <Icon name="CheckCircleIcon" size={28} className="text-green-500" />
              </div>
              <div>
                <h4 className="font-display font-800 text-navy-900 text-lg mb-1">Your download is ready!</h4>
                <p className="text-xs text-navy-500 leading-relaxed">
                  Your template is ready to download below.
                </p>
              </div>
              <a
                href={template.downloadUrl}
                download
                onClick={onClose}
                className="btn-gold w-full justify-center py-3.5 text-sm"
              >
                <Icon name="ArrowDownTrayIcon" size={16} className="text-navy-900" />
                Download {template.title}
              </a>
              <p className="text-xs text-navy-400">
                Want AI to fill this in for you?{' '}
                <Link href="/register" className="text-gold-600 font-700 hover:text-gold-700">
                  Register free →
                </Link>
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <h4 className="font-display font-800 text-navy-900 text-base mb-1">Enter your email to download</h4>
                <p className="text-xs text-navy-500 leading-relaxed">
                  We&apos;ll send you the template plus 3 expert tips on how to use it effectively in court.
                </p>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200">
                  <Icon name="ExclamationCircleIcon" size={14} className="text-red-500 flex-shrink-0" />
                  <p className="text-xs text-red-600">{error}</p>
                </div>
              )}

              <div>
                <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>EMAIL ADDRESS</label>
                <input
                  type="email"
                  placeholder="your@email.com"
                  className="input-light w-full"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-gold w-full justify-center py-3.5 text-sm disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Icon name="ArrowDownTrayIcon" size={16} className="text-navy-900" />
                    Get Free Template
                  </>
                )}
              </button>

              <div className="flex items-center gap-2 justify-center">
                <Icon name="LockClosedIcon" size={11} className="text-navy-400 flex-shrink-0" />
                <span className="text-xs text-navy-400">No spam. Unsubscribe anytime.</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [gateTemplate, setGateTemplate] = useState<typeof documentTemplates[0] | null>(null);

  const filtered = documentTemplates.filter((t) => {
    const matchesCategory = selectedCategory === 'All' || t.category === selectedCategory;
    const matchesSearch =
      !searchQuery ||
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />

      {/* Email gate modal */}
      {gateTemplate && (
        <EmailGateModal template={gateTemplate} onClose={() => setGateTemplate(null)} />
      )}

      {/* Hero */}
      <section className="pt-24 sm:pt-28 lg:pt-32 pb-8 sm:pb-12 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="mb-4 sm:mb-6">
            <BackButton />
          </div>

          {/* Free badge */}
          <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-full mb-4 sm:mb-5"
            style={{ background: 'rgba(34,197,94,0.10)', border: '1px solid rgba(34,197,94,0.4)' }}>
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />
            <span className="label-tag text-green-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>
              100% Free — Enter Email to Download
            </span>
          </div>

          <h1
            className="text-navy-900 font-display font-800 mb-3"
            style={{ fontSize: 'clamp(1.8rem, 6vw, 3.5rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}
          >
            Free Document<br className="hidden sm:block" />
            <span className="shimmer-gold"> Templates.</span>
          </h1>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-xl mb-6 sm:mb-8">
            Download professionally formatted court document templates for free. Enter your email to download — we&apos;ll also send expert tips on how to use each template effectively.
          </p>

          {/* Search + Filter */}
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-6 sm:mb-8">
            <div className="relative flex-1">
              <Icon name="MagnifyingGlassIcon" size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
              <input
                type="search"
                placeholder="Search templates..."
                className="input-light pl-11 w-full"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-hide">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`flex-shrink-0 px-3 py-2 rounded-full text-xs font-700 transition-all whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'bg-navy-900 text-white' :'bg-gold-100/60 text-navy-600 border border-gold-200/60 hover:bg-gold-100 hover:border-gold-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Templates grid */}
      <section className="pb-12 sm:pb-16 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filtered.map((template) => (
              <div
                key={template.id}
                className="surface-card p-5 sm:p-6 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.25)' }}>
                    <Icon name={template.icon as any} size={18} className="text-gold-600" />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {template.popular && (
                      <span className="badge badge-gold text-xs">Popular</span>
                    )}
                    <span className="px-2 py-0.5 rounded-full text-xs font-700 bg-gold-100/60 border border-gold-200/40 text-navy-600">{template.category}</span>
                  </div>
                </div>

                <div className="flex-1">
                  <h3 className="font-display font-700 text-navy-900 text-base leading-tight mb-2">{template.title}</h3>
                  <p className="text-navy-700/60 text-xs leading-relaxed">{template.description}</p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-navy-100/60">
                  <span className="flex items-center gap-1.5 text-xs text-navy-500/60">
                    <Icon name="DocumentTextIcon" size={12} />
                    {template.pages}
                  </span>
                  <button
                    onClick={() => setGateTemplate(template)}
                    className="btn-gold text-xs py-2 px-4"
                  >
                    <Icon name="ArrowDownTrayIcon" size={13} className="text-navy-900" />
                    Download Free
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="text-center py-16">
              <Icon name="DocumentTextIcon" size={40} className="text-navy-200 mx-auto mb-4" />
              <p className="text-navy-500 text-sm">No templates found for &quot;{searchQuery}&quot;</p>
              <button onClick={() => { setSearchQuery(''); setSelectedCategory('All'); }} className="mt-3 text-gold-600 text-sm font-700 hover:text-gold-700">
                Clear search
              </button>
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 bg-navy-900">
        <div className="max-w-3xl mx-auto text-center">
          <div className="w-8 h-px bg-gold-500 mx-auto mb-4" />
          <h2 className="font-display font-800 text-white mb-3" style={{ fontSize: 'clamp(1.5rem, 4vw, 2.5rem)', lineHeight: '1.1' }}>
            Want AI to Fill These In For You?
          </h2>
          <p className="text-white/60 text-sm sm:text-base leading-relaxed mb-6 max-w-lg mx-auto">
            Our AI assistant completes these templates in minutes using your case details. Register for full access to every tool.
          </p>
          <Link href="/register" className="btn-gold text-sm py-4 px-10 inline-flex items-center gap-2 justify-center">
            <Icon name="ShieldCheckIcon" size={18} className="text-navy-900" />
            Register Now — £45/month
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  );
}
