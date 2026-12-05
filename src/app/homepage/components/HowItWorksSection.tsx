'use client';

import React, { useEffect, useRef } from 'react';
import Icon from '@/components/ui/AppIcon';


const steps = [
  {
    number: '01',
    title: 'Register Free',
    description: 'Create your account in minutes — no credit card required to get started.',
    icon: 'UserPlusIcon',
    color: 'text-gold-600',
    bg: 'rgba(201,168,76,0.12)',
    border: 'rgba(201,168,76,0.55)',
    numColor: '#A8832A',
    detail: 'Takes less than 2 minutes',
  },
  {
    number: '02',
    title: 'Explore the Tools',
    description: 'Access the AI legal assistant and all 18 tools to research, strategise, and build your case.',
    icon: 'SparklesIcon',
    color: 'text-blue-400',
    bg: 'rgba(59,130,246,0.10)',
    border: 'rgba(59,130,246,0.35)',
    numColor: '#3B82F6',
    detail: 'Full access, no restrictions',
  },
  {
    number: '03',
    title: 'Prepare Your Documents',
    description: 'Use the AI-powered document builder to create court-ready position statements, chronologies, and evidence bundles.',
    icon: 'DocumentTextIcon',
    color: 'text-purple-400',
    bg: 'rgba(167,139,250,0.10)',
    border: 'rgba(167,139,250,0.35)',
    numColor: '#A78BFA',
    detail: '50+ templates included',
  },
  {
    number: '04',
    title: 'Walk Into Court Ready',
    description: 'Walk into every hearing confident and fully prepared. Track contact, log communications, and manage your case from one dashboard.',
    icon: 'BuildingLibraryIcon',
    color: 'text-green-400',
    bg: 'rgba(34,197,94,0.10)',
    border: 'rgba(34,197,94,0.35)',
    numColor: '#22C55E',
    detail: 'Never face court alone',
  },
];

const HowItWorksSection: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
          }
        });
      },
      { threshold: 0.1 }
    );

    const elements = sectionRef.current?.querySelectorAll('.reveal-hidden, .reveal-left, .reveal-right');
    elements?.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} id="how-it-works" className="py-16 sm:py-24 px-4 sm:px-6 bg-white">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="reveal-hidden text-center mb-12 sm:mb-16">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>How It Works</span>
            <div className="w-8 h-px bg-gold-500" />
          </div>
          <h2 className="section-title text-navy-900 mb-3">
            From Registration to<br />
            <span className="text-gold-gradient">Court-Ready in Days</span>
          </h2>
          <p className="text-navy-700/60 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
            Four simple steps to go from uncertain to fully prepared for your family court hearing.
          </p>
        </div>

        {/* Steps grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {steps.map((step, index) => (
            <div key={step.number} className="reveal-hidden flex flex-col gap-4 relative">
              {/* Connector line (hidden on last item) */}
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-8 left-full w-full h-px z-0" style={{ background: 'rgba(201,168,76,0.20)', width: 'calc(100% - 2rem)', left: 'calc(100% - 1rem)' }} />
              )}

              {/* Step number + icon */}
              <div className="relative z-10 flex items-center gap-3">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
                  style={{ background: step.bg, border: `1.5px solid ${step.border}` }}
                >
                  <Icon name={step.icon as any} size={24} className={step.color} />
                </div>
                <span
                  className="font-mono font-700 text-2xl leading-none"
                  style={{ color: step.numColor, opacity: 0.35 }}
                >
                  {step.number}
                </span>
              </div>

              {/* Content */}
              <div>
                <h3 className="font-display font-800 text-navy-900 text-base mb-2 leading-tight">
                  {step.title}
                </h3>
                <p className="text-navy-700/65 text-sm leading-relaxed mb-3">
                  {step.description}
                </p>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-gold-500/60 flex-shrink-0" />
                  <span className="text-xs text-navy-500/60 font-600">{step.detail}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default HowItWorksSection;