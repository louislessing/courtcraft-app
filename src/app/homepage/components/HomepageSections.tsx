'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import Link from 'next/link';
import NavigationExpertWidget from '@/components/NavigationExpertWidget';
import McKenzieFriendSection from './McKenzieFriendSection';

const TestimonialsSection = dynamic(() => import('./TestimonialsSection'));
const PricingSection = dynamic(() => import('./PricingSection'));
const Footer = dynamic(() => import('@/components/Footer'));

export default function HomepageSections() {
  return (
    <Suspense fallback={null}>
      <TestimonialsSection />
      <div className="py-4 px-4 text-center">
        <p className="text-xs text-navy-400/70">
          Not a law firm · AI guidance only ·{' '}
          <Link href="/disclaimer" className="underline hover:text-navy-600 transition-colors">
            Full Disclaimer →
          </Link>
        </p>
      </div>
      <PricingSection />
      <McKenzieFriendSection />
      <Footer />
      <NavigationExpertWidget />
    </Suspense>
  );
}
