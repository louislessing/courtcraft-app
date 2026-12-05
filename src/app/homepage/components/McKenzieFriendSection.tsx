'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';

const sessionFeatures = [
  { icon: 'MagnifyingGlassIcon', text: 'Complete & comprehensive case analysis' },
  { icon: 'DocumentTextIcon', text: 'Case document review & organisation' },
  { icon: 'PencilSquareIcon', text: 'Position statement drafting assistance' },
  { icon: 'FolderOpenIcon', text: 'Evidence bundle preparation' },
  { icon: 'ScaleIcon', text: 'Court procedure guidance' },
  { icon: 'AcademicCapIcon', text: 'Hearing preparation support' },
  { icon: 'ClipboardDocumentListIcon', text: 'Note-taking during sessions' },
];

const McKenzieFriendSection: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('revealed');
        });
      },
      { threshold: 0.1 }
    );
    const els = sectionRef.current?.querySelectorAll('.reveal-hidden');
    els?.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} id="mckenzie-friend" className="py-8 sm:py-12 px-4 sm:px-6 bg-white relative overflow-hidden">
      {/* Subtle background accent */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold-500/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold-500/20 to-transparent" />
        <div className="absolute top-1/2 right-0 -translate-y-1/2 w-96 h-96 rounded-full bg-gold-500 opacity-[0.025] blur-3xl" />
      </div>

      <div className="max-w-6xl mx-auto relative">
        {/* Section header */}
        <div className="reveal-hidden text-center mb-6 sm:mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-8 h-px bg-gold-500/50" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>
              Optional Add-On Service
            </span>
            <div className="w-8 h-px bg-gold-500/50" />
          </div>
          <h2 className="section-title text-navy-900 mb-3">
            1-on-1 McKenzie Friend<br />
            <span className="text-gold-gradient">Pay Per Session</span>
          </h2>
          <p className="text-navy-700/60 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
            Professional lay support sessions — expert guidance when you need it most. Available as a standalone service, no subscription required.
          </p>
        </div>

        {/* Main card */}
        <div className="reveal-hidden max-w-5xl mx-auto">
          <div className="rounded-3xl border border-gray-100 bg-gray-50 shadow-sm overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-2">

              {/* Left: Features */}
              <div className="p-6 sm:p-10 border-b lg:border-b-0 lg:border-r border-gray-100">
                <div className="flex items-center gap-3 mb-5 sm:mb-6">
                  <div className="w-10 h-10 rounded-2xl bg-navy-900 flex items-center justify-center flex-shrink-0">
                    <Icon name="UserGroupIcon" size={20} className="text-gold-400" />
                  </div>
                  <div>
                    <h3 className="font-display font-800 text-navy-900 text-lg">What&apos;s Included</h3>
                    <p className="text-xs text-navy-700/50">Every session covers the following</p>
                  </div>
                </div>

                <div className="space-y-2.5 sm:space-y-3 mb-6 sm:mb-7">
                  {sessionFeatures.map((feature) => (
                    <div key={feature.text} className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-gold-500/10 border border-gold-500/20 flex items-center justify-center flex-shrink-0">
                        <Icon name={feature.icon as any} size={13} className="text-gold-600" />
                      </div>
                      <span className="text-sm text-navy-700/75">{feature.text}</span>
                    </div>
                  ))}
                </div>

                {/* Trust badges */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { icon: 'ClockIcon', label: 'Flexible', desc: 'Book anytime' },
                    { icon: 'ShieldCheckIcon', label: 'GDPR', desc: 'Fully compliant' },
                    { icon: 'LockClosedIcon', label: 'Private', desc: 'Confidential' },
                  ].map((item) => (
                    <div key={item.label} className="flex flex-col items-center gap-1.5 p-2.5 sm:p-3 rounded-2xl bg-white border border-gray-100 text-center shadow-sm">
                      <div className="w-7 h-7 rounded-xl bg-navy-900 flex items-center justify-center">
                        <Icon name={item.icon as any} size={13} className="text-gold-400" />
                      </div>
                      <p className="font-display font-700 text-navy-900 text-xs leading-tight">{item.label}</p>
                      <p className="text-xs text-navy-700/45 hidden sm:block">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Pricing & CTA */}
              <div className="p-6 sm:p-10 bg-white border-t lg:border-t-0 lg:border-l border-gray-100 flex flex-col justify-between">
                <div>
                  {/* Optional service badge */}
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/30 mb-5 sm:mb-6">
                    <div className="w-1.5 h-1.5 rounded-full bg-gold-500" />
                    <span className="text-gold-600 text-xs font-display font-600 tracking-wide">Optional Service — No Subscription Needed</span>
                  </div>

                  {/* Price */}
                  <div className="mb-2">
                    <div className="flex items-end gap-1">
                      <span className="font-display font-900 text-navy-900 leading-none" style={{ fontSize: 'clamp(2.5rem, 10vw, 4.5rem)' }}>£50</span>
                      <span className="font-display font-500 text-navy-400 text-lg mb-2">/hour</span>
                    </div>
                  </div>
                  <p className="text-navy-400 text-sm mb-5 sm:mb-6">
                    Professional McKenzie Friend support — book instantly online. Confirmation email sent on payment.
                  </p>

                  <div className="w-12 h-px bg-gold-500/30 mb-5 sm:mb-6" />

                  {/* Checklist */}
                  <div className="space-y-2.5 sm:space-y-3 mb-6 sm:mb-8">
                    {[
                      'No subscription required',
                      'Book as many sessions as you need',
                      'Experienced, vetted McKenzie Friends',
                      'Complete & comprehensive case analysis',
                      'GDPR compliant — your data stays private',
                      'Confirmation email with session details',
                    ].map((item) => (
                      <div key={item} className="flex items-start gap-3">
                        <div className="w-5 h-5 rounded-full bg-gold-500/10 border border-gold-500/25 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Icon name="CheckIcon" size={10} className="text-gold-600" />
                        </div>
                        <span className="text-sm text-navy-600 leading-snug">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* CTA */}
                <div>
                  <Link
                    href="/mckenzie-friend"
                    className="w-full btn-gold py-4 justify-center text-base flex items-center gap-2 min-h-[52px]"
                  >
                    <Icon name="CalendarDaysIcon" size={18} className="text-navy-900" />
                    Book a Session
                  </Link>
                  <p className="text-center text-xs text-navy-400/60 mt-3">
                    Secure payment · Confirmation email sent instantly
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default McKenzieFriendSection;
