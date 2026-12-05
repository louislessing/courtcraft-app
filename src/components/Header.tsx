'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';
import MaintenanceBanner from '@/components/MaintenanceBanner';


const Header: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const { user, profile, signOut, loading: authLoading } = useAuth();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Proactively prefetch authenticated routes so the user menu navigates
  // instantly. The default `<Link>` prefetch only fires when a link enters
  // the viewport, but dropdown items are hidden until clicked.
  useEffect(() => {
    if (!user) return;
    try {
      router.prefetch('/dashboard');
      router.prefetch('/profile');
      router.prefetch('/subscription');
    } catch {
      // ignore prefetch failures
    }
  }, [user, router]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };
    if (mobileOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [mobileOpen]);

  // Close user menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    if (userMenuOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [userMenuOpen]);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    setMobileOpen(false);
    await signOut();
    router.push('/sign-in');
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'User';
  const initials = displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);

  const navLinks = [
    { label: 'About', href: '/about' },
    { label: 'How It Works', href: '/how-it-works' },
    { label: 'Features', href: '/features' },
    { label: 'Blog', href: '/blog' },
    { label: 'Pricing', href: '/pricing' },
  ];

  return (
    <header
      ref={menuRef}
      suppressHydrationWarning
      // `top` is driven by the `--banner-height` CSS variable set by
      // <MaintenanceBanner /> (and any other fixed top-of-viewport banner),
      // so this header slides down to sit below the announcement bar and
      // snaps back to the top of the viewport when the bar is dismissed.
      style={{ top: 'var(--banner-height, 0px)' }}
      className={`fixed left-0 right-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'bg-navy-900/95 backdrop-blur-md shadow-navy border-b border-white/10 py-2 sm:py-3'
          : 'bg-white/90 backdrop-blur-md border-b border-navy-900/08 py-3 sm:py-4 lg:py-5'
      }`}
    >
      <div suppressHydrationWarning className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between">
        {/* Logo */}
        <Link href="/homepage" className="flex items-center gap-2 sm:gap-3 group flex-shrink-0">
          <AppLogo
            size={28}
            iconName="ScaleIcon"
            className="text-gold-500"
          />
          <div className="flex flex-col">
            <span className={`font-display font-900 text-sm sm:text-base lg:text-lg tracking-tight leading-none ${scrolled ? 'text-white' : 'text-navy-900'}`}>
              Court<span className="text-gold-500">Craft</span>
            </span>
            <span className={`label-tag opacity-70 leading-none ${scrolled ? 'text-gold-400' : 'text-gold-600'}`} style={{ fontSize: '7px' }}>
              Advocate
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-6 xl:gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={`text-xs font-bold tracking-widest uppercase transition-colors hover:text-gold-500 ${scrolled ? 'text-white/60' : 'text-navy-700/70'}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* CTA */}
        <div className="hidden lg:flex items-center gap-3 xl:gap-4">
          <Link
            href="/contact"
            className={`flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase transition-colors hover:text-gold-500 ${scrolled ? 'text-white/60' : 'text-navy-700/70'}`}
            aria-label="Contact support"
          >
            <Icon name="EnvelopeIcon" size={14} />
            <span className="hidden xl:inline">Contact</span>
          </Link>

          {authLoading ? (
            <div className="w-28" />
          ) : user ? (
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className={`flex items-center gap-2.5 py-2 px-3 rounded-full border transition-all ${
                  scrolled
                    ? 'border-white/20 hover:border-gold-500 text-white' :'border-navy-900/15 hover:border-gold-500 text-navy-800'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-full bg-gold-500 flex items-center justify-center text-navy-900 font-display font-700 flex-shrink-0"
                  style={{ fontSize: '11px' }}
                >
                  {initials}
                </span>
                <span className="text-xs font-700 tracking-wide max-w-[120px] truncate">
                  {displayName}
                </span>
                <Icon name="ChevronDownIcon" size={12} className={`transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {userMenuOpen && (
                <div className={`absolute right-0 top-full mt-2 w-56 rounded-xl shadow-lg border overflow-hidden z-50 ${
                  scrolled ? 'bg-navy-800 border-white/10' : 'bg-white border-navy-900/10'
                }`}>
                  <div className={`px-4 py-3 border-b ${scrolled ? 'border-white/10' : 'border-navy-900/08'}`}>
                    <p className={`text-sm font-display font-700 ${scrolled ? 'text-white' : 'text-navy-900'}`}>{displayName}</p>
                    <p className={`text-xs truncate ${scrolled ? 'text-white/50' : 'text-navy-500'}`}>{user.email}</p>
                  </div>
                  <div className="py-1">
                    <Link
                      href="/dashboard"
                      prefetch
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-4 py-2.5 text-xs font-600 transition-colors ${
                        scrolled ? 'text-white/70 hover:bg-white/05 hover:text-gold-400' : 'text-navy-700 hover:bg-gold-50 hover:text-gold-700'
                      }`}
                    >
                      <Icon name="Squares2X2Icon" size={15} />
                      Dashboard
                    </Link>
                    <Link
                      href="/profile"
                      prefetch
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-4 py-2.5 text-xs font-600 transition-colors ${
                        scrolled ? 'text-white/70 hover:bg-white/05 hover:text-gold-400' : 'text-navy-700 hover:bg-gold-50 hover:text-gold-700'
                      }`}
                    >
                      <Icon name="UserCircleIcon" size={15} />
                      Profile
                    </Link>
                    <Link
                      href="/subscription"
                      prefetch
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-4 py-2.5 text-xs font-600 transition-colors ${
                        scrolled ? 'text-white/70 hover:bg-white/05 hover:text-gold-400' : 'text-navy-700 hover:bg-gold-50 hover:text-gold-700'
                      }`}
                    >
                      <Icon name="CreditCardIcon" size={15} />
                      Subscription
                    </Link>
                  </div>
                  <div className={`border-t py-1 ${scrolled ? 'border-white/10' : 'border-navy-900/08'}`}>
                    <button
                      onClick={handleSignOut}
                      className={`flex items-center gap-2.5 px-4 py-2.5 text-xs font-600 w-full transition-colors ${
                        scrolled ? 'text-red-400 hover:bg-red-500/10' : 'text-red-500 hover:bg-red-50'
                      }`}
                    >
                      <Icon name="ArrowRightOnRectangleIcon" size={15} />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/sign-in" className={`btn-outline text-xs py-2.5 px-5 xl:py-3 xl:px-6 ${scrolled ? '!text-white !border-white/40 hover:!border-gold-500 hover:!text-gold-400' : ''}`}>
                Sign In
              </Link>
              <div className="flex flex-col items-center gap-0.5">
                <Link href="/register" className="btn-gold text-xs py-2.5 px-5 xl:py-3 xl:px-6">
                  Register Now
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Mobile: Auth + Menu Toggle */}
        <div className="lg:hidden flex items-center gap-2">
          {authLoading ? (
            <div className="w-16" />
          ) : user ? (
            <Link
              href="/dashboard"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full border transition-colors ${
                scrolled
                  ? 'border-white/20 text-white hover:border-gold-500' :'border-navy-900/20 text-navy-800 hover:border-gold-500'
              }`}
            >
              <span
                className="w-6 h-6 rounded-full bg-gold-500 flex items-center justify-center text-navy-900 font-display font-700 flex-shrink-0"
                style={{ fontSize: '9px' }}
              >
                {initials}
              </span>
              <span className="text-xs font-700 tracking-wide max-w-[80px] truncate">{displayName.split(' ')[0]}</span>
            </Link>
          ) : (
            <Link
              href="/sign-in"
              className={`text-xs font-bold tracking-wide uppercase px-3 py-2 rounded-full border transition-colors ${
                scrolled
                  ? 'text-white/70 border-white/20 hover:border-gold-500 hover:text-gold-400' :'text-navy-700 border-navy-900/20 hover:border-gold-500 hover:text-gold-600'
              }`}
            >
              Sign In
            </Link>
          )}
          <button
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors flex-shrink-0 ${scrolled ? 'bg-navy-700 border-navy-600 text-white' : 'bg-white border-navy-900/15 text-navy-900'}`}
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            <Icon name={mobileOpen ? 'XMarkIcon' : 'Bars3Icon'} size={20} />
          </button>
        </div>
      </div>

      {/* Mobile Menu — slide down */}
      <div
        className={`lg:hidden border-t overflow-hidden transition-all duration-300 ease-in-out ${
          mobileOpen ? 'max-h-screen opacity-100' : 'max-h-0 opacity-0'
        } ${scrolled ? 'bg-navy-900/95 backdrop-blur-md border-white/10' : 'bg-white border-navy-900/10 shadow-xl'}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-0.5">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={`font-display font-700 text-sm uppercase tracking-widest hover:text-gold-500 transition-colors py-3.5 px-3 border-b rounded-lg hover:bg-gold-500/5 flex items-center min-h-[52px] ${scrolled ? 'text-white/70 border-white/05' : 'text-navy-700/70 border-navy-900/08'}`}
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/dashboard"
            className={`font-display font-700 text-sm uppercase tracking-widest hover:text-gold-500 transition-colors py-3.5 px-3 border-b rounded-lg hover:bg-gold-500/5 flex items-center min-h-[52px] ${scrolled ? 'text-white/70 border-white/05' : 'text-navy-700/70 border-navy-900/08'}`}
            onClick={() => setMobileOpen(false)}
          >
            Dashboard
          </Link>
          <Link
            href="/contact"
            className={`flex items-center gap-2 font-display font-700 text-sm uppercase tracking-widest hover:text-gold-500 transition-colors py-3.5 px-3 border-b rounded-lg hover:bg-gold-500/5 min-h-[52px] ${scrolled ? 'text-white/70 border-white/05' : 'text-navy-700/70 border-navy-900/08'}`}
            onClick={() => setMobileOpen(false)}
          >
            <Icon name="EnvelopeIcon" size={15} />
            Contact
          </Link>
          <div className={`flex flex-col gap-3 pt-4 pb-3 border-t ${scrolled ? 'border-white/10' : 'border-navy-900/10'}`}>
            {user ? (
              <div className="flex flex-col gap-2">
                <div className={`flex items-center gap-3 px-3 py-2 rounded-xl ${scrolled ? 'bg-white/05' : 'bg-navy-50'}`}>
                  <span className="w-8 h-8 rounded-full bg-gold-500 flex items-center justify-center text-navy-900 font-display font-700" style={{ fontSize: '12px' }}>
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-sm font-display font-700 truncate ${scrolled ? 'text-white' : 'text-navy-900'}`}>{displayName}</p>
                    <p className={`text-xs truncate ${scrolled ? 'text-white/50' : 'text-navy-500'}`}>{user.email}</p>
                  </div>
                </div>
                <button
                  onClick={handleSignOut}
                  className={`flex items-center justify-center gap-2 w-full min-h-[48px] rounded-full border text-sm font-700 transition-colors ${
                    scrolled ? 'border-red-400/30 text-red-400 hover:bg-red-500/10' : 'border-red-200 text-red-500 hover:bg-red-50'
                  }`}
                >
                  <Icon name="ArrowRightOnRectangleIcon" size={16} />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1">
                <Link href="/register" className="btn-gold text-center justify-center w-full min-h-[52px] text-sm" onClick={() => setMobileOpen(false)}>
                  Register Now
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;