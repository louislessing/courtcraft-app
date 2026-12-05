/**
 * CourtCraft Advocate™ — Footer Component
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 */

'use client';

import React from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';

const Footer: React.FC = () => {
  return (
    <footer className="bg-navy-900 border-t border-white/10 py-5 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        {/* Main row */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          {/* Brand */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="font-display font-900 text-sm tracking-tight text-white">
              Court<span className="text-gold-500">Craft</span>
            </span>
            <span className="text-white/20 text-xs">·</span>
            <span className="text-xs text-gold-400 font-display font-700 tracking-widest uppercase">Advocate™</span>
          </div>

          {/* Nav links */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-white/50 tracking-widest uppercase">
            {[
              { label: 'Home', href: '/homepage' },
              { label: 'About', href: '/about' },
              { label: 'Blog', href: '/blog' },
              { label: 'Templates', href: '/templates' },
              { label: 'Dashboard', href: '/dashboard' },
              { label: 'Sign Up', href: '/register' },
            ].map((link, i, arr) => (
              <React.Fragment key={link.label}>
                <Link href={link.href} className="hover:text-gold-400 transition-colors py-0.5">
                  {link.label}
                </Link>
                {i < arr.length - 1 && <span className="text-white/20">·</span>}
              </React.Fragment>
            ))}
          </div>

          {/* Email */}
          <a
            href="mailto:support@courtcraftadvocate.com"
            className="flex items-center gap-1.5 text-xs text-white/40 hover:text-gold-400 transition-colors flex-shrink-0"
          >
            <Icon name="EnvelopeIcon" size={12} className="flex-shrink-0" />
            <span>support@courtcraftadvocate.com</span>
          </a>
        </div>

        {/* Bottom row */}
        <div className="border-t border-white/10 pt-3 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-white/30 text-center sm:text-left">
            © 2024–2026 CourtCraft Advocate
            <Link href="/admin/login" className="cursor-default" tabIndex={-1} aria-hidden="true">™</Link>
            {' '}Ltd. · Not a law firm · McKenzie Friend lay support only
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-white/35 tracking-widest uppercase">
            {[
              { label: 'Privacy', href: '/privacy' },
              { label: 'Terms', href: '/terms' },
              { label: 'Disclaimer', href: '/disclaimer' },
              { label: 'DMCA', href: '/dmca' },
              { label: 'Compliance', href: '/compliance' },
            ].map((link, i, arr) => (
              <React.Fragment key={link.label}>
                <Link href={link.href} className="hover:text-gold-400 transition-colors py-0.5">
                  {link.label}
                </Link>
                {i < arr.length - 1 && <span className="text-white/20">·</span>}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;