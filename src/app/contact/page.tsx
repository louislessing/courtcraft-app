'use client';

import React, { useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';
import Icon from '@/components/ui/AppIcon';

export default function ContactPage() {
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setError('Please fill in your name, email, and message.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (!res.ok) throw new Error('Failed to send message.');
      setSubmitted(true);
    } catch {
      setError('Something went wrong. Please email us directly at support@courtcraftadvocate.com');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />

      {/* Hero */}
      <section className="pt-24 sm:pt-28 lg:pt-32 pb-8 sm:pb-12 px-4 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="mb-4 sm:mb-6">
            <BackButton />
          </div>
          <div className="flex items-center gap-3 mb-3 sm:mb-4">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>
              We Reply Within 24 Hours
            </span>
          </div>
          <h1
            className="text-navy-900 font-display font-800 mb-3"
            style={{ fontSize: 'clamp(1.8rem, 6vw, 3.5rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}
          >
            Get in Touch.<br className="hidden sm:block" />
            <span className="shimmer-gold"> We&apos;re Here to Help.</span>
          </h1>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-xl">
            Have a question before signing up? Need support with your account? We reply to every message within 24 hours — usually much sooner.
          </p>
        </div>
      </section>

      {/* Main content */}
      <section className="pb-8 sm:pb-12 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 lg:gap-12">

            {/* Left: Contact info */}
            <div className="lg:col-span-2 flex flex-col gap-5">
              {/* Direct email */}
              <div className="rounded-2xl p-5 sm:p-6 flex flex-col gap-3"
                style={{ background: '#0f1f3d', border: '1px solid rgba(201,168,76,0.2)' }}>
                <div className="w-10 h-10 rounded-xl bg-gold-500/15 flex items-center justify-center">
                  <Icon name="EnvelopeIcon" size={20} className="text-gold-400" />
                </div>
                <div>
                  <p className="label-tag text-gold-500 mb-1" style={{ fontSize: '9px' }}>EMAIL US DIRECTLY</p>
                  <a
                    href="mailto:support@courtcraftadvocate.com"
                    className="text-white font-display font-700 text-sm hover:text-gold-400 transition-colors break-all"
                  >
                    support@courtcraftadvocate.com
                  </a>
                </div>
                <div className="flex items-center gap-2 pt-1 border-t border-white/10">
                  <div className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0" />
                  <span className="text-xs text-white/50">We reply within 24 hours</span>
                </div>
              </div>

              {/* Response promise */}
              <div className="rounded-2xl p-5 sm:p-6 flex flex-col gap-3"
                style={{ background: '#fafbfc', border: '1px solid rgba(26,53,96,0.12)' }}>
                <div className="w-10 h-10 rounded-xl bg-gold-100 flex items-center justify-center">
                  <Icon name="ClockIcon" size={20} className="text-gold-600" />
                </div>
                <div>
                  <p className="font-display font-700 text-navy-900 text-sm mb-1">Our Response Promise</p>
                  <p className="text-xs text-navy-600 leading-relaxed">
                    Every message is read and replied to by a real person — not a bot. We understand you may be dealing with urgent court matters, so we treat every enquiry with the urgency it deserves.
                  </p>
                </div>
              </div>

              {/* Common questions */}
              <div className="rounded-2xl p-5 sm:p-6 flex flex-col gap-3"
                style={{ background: '#fafbfc', border: '1px solid rgba(26,53,96,0.12)' }}>
                <p className="label-tag text-navy-500 mb-1" style={{ fontSize: '9px' }}>COMMON QUESTIONS</p>
                {[
                  'How does the AI legal assistant work?',
                  'Can I cancel my subscription anytime?',
                  'What is a McKenzie Friend?',
                  'Is my data secure and private?',
                ].map((q) => (
                  <div key={q} className="flex items-start gap-2">
                    <Icon name="ChevronRightIcon" size={12} className="text-gold-500 flex-shrink-0 mt-0.5" />
                    <span className="text-xs text-navy-600">{q}</span>
                  </div>
                ))}
                <a href="/about" className="text-xs text-gold-600 font-700 hover:text-gold-700 transition-colors mt-1">
                  View full FAQ →
                </a>
              </div>
            </div>

            {/* Right: Form */}
            <div className="lg:col-span-3">
              {submitted ? (
                <div className="rounded-2xl p-8 sm:p-10 flex flex-col items-center text-center gap-4"
                  style={{ background: '#fafbfc', border: '1px solid rgba(26,53,96,0.12)' }}>
                  <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                    <Icon name="CheckCircleIcon" size={32} className="text-green-500" />
                  </div>
                  <h2 className="font-display font-800 text-navy-900 text-xl">Message Sent!</h2>
                  <p className="text-navy-600 text-sm leading-relaxed max-w-sm">
                    Thank you for reaching out. We&apos;ll reply to <span className="text-gold-600 font-700">{formData.email}</span> within 24 hours.
                  </p>
                  <button
                    onClick={() => { setSubmitted(false); setFormData({ name: '', email: '', phone: '', message: '' }); }}
                    className="btn-outline text-sm py-3 px-6 mt-2"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="rounded-2xl p-6 sm:p-8 flex flex-col gap-5"
                  style={{ background: '#fafbfc', border: '1px solid rgba(26,53,96,0.12)' }}>
                  <div>
                    <h2 className="font-display font-800 text-navy-900 text-xl mb-1">Send Us a Message</h2>
                    <p className="text-xs text-navy-500">We reply within 24 hours — usually much sooner.</p>
                  </div>

                  {error && (
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-red-50 border border-red-200">
                      <Icon name="ExclamationCircleIcon" size={16} className="text-red-500 flex-shrink-0" />
                      <p className="text-xs text-red-600">{error}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>Full Name *</label>
                      <input
                        type="text"
                        placeholder="Your full name"
                        className="input-light w-full"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>Email Address *</label>
                      <input
                        type="email"
                        placeholder="your@email.com"
                        className="input-light w-full"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>Phone Number (optional)</label>
                    <input
                      type="tel"
                      placeholder="+44 7700 000000"
                      className="input-light w-full"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>Your Message *</label>
                    <textarea
                      placeholder="Tell us how we can help you..."
                      rows={5}
                      className="input-light w-full resize-none"
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-gold justify-center py-4 disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Icon name="PaperAirplaneIcon" size={16} className="text-navy-900" />
                        Send Message
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-2">
                    <Icon name="LockClosedIcon" size={12} className="text-green-500 flex-shrink-0" />
                    <span className="text-xs text-navy-400">Your information is kept private and never shared</span>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
