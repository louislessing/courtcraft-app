'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';
import MaintenanceBanner from '@/components/MaintenanceBanner';


export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // NOTE: We intentionally do NOT prefetch /admin/dashboard here. Prefetching a
  // middleware-protected route while still logged out caches the "redirect to
  // login" response in the client Router Cache. After login sets the auth
  // cookie, router.replace() would then reuse that stale cached redirect and the
  // spinner would hang forever (only working after a hard refresh). See the
  // navigation logic below for how we force a fresh, cookie-aware navigation.

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        // The auth cookie is now set. Invalidate the client Router Cache so the
        // dashboard is re-fetched with the new cookie (rather than any stale,
        // pre-login redirect), then navigate. Client-side nav is used first
        // because window.location can be blocked inside sandboxed preview
        // iframes. Keep the loader visible until the new route mounts — do NOT
        // clear `loading` on success.
        router.refresh();
        router.replace('/admin/dashboard');

        // Safety net for the live domain: if the client navigation is swallowed
        // (e.g. a stale Router Cache entry or cookie-propagation timing), force a
        // full page navigation so the user is never stuck on the spinner. This is
        // a no-op when the client nav already succeeded (we're no longer on the
        // login route).
        setTimeout(() => {
          if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin/login')) {
            window.location.assign('/admin/dashboard');
          }
        }, 1200);
        return;
      }

      setError(data.error || 'Invalid password. Access denied.');
      setLoading(false);
    } catch {
      setError('Connection error. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div
      // Push the centering region below the fixed <MaintenanceBanner /> so the
      // login card isn't visually centered against the banner overlay.
      // Falls back to `0` when no banner is rendered.
      style={{ paddingTop: 'var(--banner-height, 0px)' }}
      className="min-h-screen bg-white flex items-center justify-center px-4 py-8 sm:py-10"
    >
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-10">
          <div className="flex items-center justify-center gap-3 mb-6">
            <AppLogo size={40} iconName="ScaleIcon" className="text-yellow-600" />
            <div className="flex flex-col text-left">
              <span className="font-display font-900 text-xl text-black tracking-tight leading-none">
                Court<span className="text-yellow-600">Craft</span>
              </span>
              <span className="text-yellow-600 leading-none" style={{ fontSize: '9px', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
                Advocate
              </span>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 bg-yellow-50 border border-yellow-200 rounded-full px-4 py-1.5 mb-4">
            <svg className="w-3.5 h-3.5 text-yellow-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
            </svg>
            <span className="text-yellow-700 text-xs font-bold tracking-widest uppercase">Admin Access</span>
          </div>
          <h1 className="font-display text-2xl font-700 text-black mb-2">Service Dashboard</h1>
          <p className="text-gray-500 text-sm">Restricted to authorised administrators only</p>
        </div>

        {/* Login Card */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold tracking-widest uppercase text-gray-500 mb-2">
                Admin Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                required
                autoComplete="current-password"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3.5 text-black placeholder-gray-400 text-base sm:text-sm focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-300 transition-all"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <p className="text-red-600 text-sm">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !password}
              className="w-full bg-black hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm tracking-widest uppercase rounded-xl py-3.5 transition-all duration-200 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Verifying...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                  </svg>
                  Access Dashboard
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-gray-400 text-xs mt-6">
          Unauthorised access attempts are logged and monitored.
        </p>
      </div>
    </div>
  );
}
