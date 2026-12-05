'use client';

import React from 'react';

import Icon from '@/components/ui/AppIcon';

const testimonials = [
  {
    quote: "CourtCraft gave me the confidence to represent myself. The document builder created a position statement that the judge said was one of the clearest she'd seen. I got the child arrangements order I needed.",
    name: 'Sarah M.',
    caseType: 'Child Arrangements Order',
    stars: 5,
  },
  {
    quote: "I was terrified going into my financial remedy hearing. CourtCraft helped me organise my Form E, understand the process, and prepare questions for cross-examination. I walked out with a fair settlement.",
    name: 'James T.',
    caseType: 'Financial Remedy',
    stars: 5,
  },
  {
    quote: "The AI Agent answered questions I couldn\'t afford to ask a solicitor. It cited the exact sections of the Children Act I needed. I felt like I had a legal team behind me — at a fraction of the cost.",
    name: 'Rebecca H.',
    caseType: 'Prohibited Steps Order',
    stars: 5,
  },
];

export default function TestimonialsSection() {
  return (
    <section className="py-8 sm:py-12 px-4 sm:px-6 bg-white">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>Testimonials</span>
            <div className="w-8 h-px bg-gold-500" />
          </div>
          <h2 className="section-title text-navy-900 mb-2">
            Real people. <span className="text-gold-gradient">Real outcomes.</span>
          </h2>
          <p className="text-navy-700/60 text-sm sm:text-base max-w-xl mx-auto">
            Not a generic AI. Trained specifically on UK family law and court procedure.
          </p>
        </div>

        {/* Testimonial cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {testimonials?.map((t, i) => (
            <div
              key={i}
              className="flex flex-col gap-4 p-6 sm:p-7 rounded-2xl bg-white border border-gray-100 hover:border-gold-200 hover:shadow-md transition-all duration-300"
              style={{ boxShadow: '0 2px 12px rgba(26,53,96,0.06)' }}
            >
              {/* Stars */}
              <div className="flex items-center gap-1">
                {Array.from({ length: t?.stars })?.map((_, si) => (
                  <Icon key={si} name="StarIcon" size={14} variant="solid" className="text-gold-500" />
                ))}
              </div>

              {/* Quote */}
              <p className="text-navy-700/80 text-sm leading-relaxed flex-1 italic">
                &ldquo;{t?.quote}&rdquo;
              </p>

              {/* Attribution */}
              <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
                <div className="w-9 h-9 rounded-full bg-navy-100 flex items-center justify-center flex-shrink-0">
                  <Icon name="UserIcon" size={16} className="text-navy-500" />
                </div>
                <div>
                  <p className="font-display font-700 text-navy-900 text-sm">{t?.name}</p>
                  <p className="text-xs text-navy-500/60">{t?.caseType}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="text-center mt-6">
        </div>
      </div>
    </section>
  );
}
