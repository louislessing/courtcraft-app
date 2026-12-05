'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';

// Match the same strength rules used on the register page
const passwordStrength = (p: string): { score: number; label: string; color: string } => {
  let score = 0;
  if (p.length >= 8) score++;
  if (p.length >= 12) score++;
  if (/[A-Z]/.test(p)) score++;
  if (/[0-9]/.test(p)) score++;
  if (/[^A-Za-z0-9]/.test(p)) score++;
  if (score <= 1) return { score, label: 'Very weak', color: 'bg-red-500' };
  if (score === 2) return { score, label: 'Weak', color: 'bg-orange-500' };
  if (score === 3) return { score, label: 'Fair', color: 'bg-yellow-500' };
  if (score === 4) return { score, label: 'Strong', color: 'bg-green-400' };
  return { score, label: 'Very strong', color: 'bg-emerald-400' };
};

function PasswordStrengthBar({ password }: { password: string }) {
  if (!password) return null;
  const { score, label, color } = passwordStrength(password);
  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= score ? color : 'bg-gray-200'}`}
          />
        ))}
      </div>
      <p className="text-xs text-navy-400">{label}</p>
    </div>
  );
}

const validatePassword = (v: string): string | null => {
  if (!v) return 'Password is required.';
  if (v.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(v)) return 'Include at least one uppercase letter.';
  if (!/[0-9]/.test(v)) return 'Include at least one number.';
  return null;
};

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();

      // Subscribe to auth state changes FIRST before any async work
      // so we don't miss the PASSWORD_RECOVERY event.
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if (!mounted) return;
        if (event === 'PASSWORD_RECOVERY') {
          setSessionReady(true);
          setChecking(false);
        } else if (event === 'SIGNED_IN' && session) {
          // PKCE flow: after code exchange Supabase fires SIGNED_IN
          setSessionReady(true);
          setChecking(false);
        }
      });

      // Handle legacy hash fragment flow (#access_token=...&type=recovery)
      if (typeof window !== 'undefined' && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const tokenType = hashParams.get('type');

        if (accessToken && tokenType === 'recovery') {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken ?? '',
          });
          if (!sessionError && mounted) {
            window.history.replaceState(null, '', window.location.pathname);
            setSessionReady(true);
            setChecking(false);
            return () => subscription.unsubscribe();
          }
        }
      }

      // For PKCE flow: the code in the URL is auto-exchanged by detectSessionInUrl.
      // Check if a session already exists (code may have been exchanged already).
      const { data } = await supabase.auth.getSession();
      if (mounted && data.session) {
        setSessionReady(true);
        setChecking(false);
        return () => subscription.unsubscribe();
      }

      // Give detectSessionInUrl time to exchange the code and fire the event
      const timeout = setTimeout(() => {
        if (mounted) {
          // Show the form regardless — updateUser will surface a clear error
          // if there truly is no valid recovery session.
          setSessionReady(true);
          setChecking(false);
        }
      }, 3000);

      return () => {
        clearTimeout(timeout);
        subscription.unsubscribe();
      };
    };

    let cleanup: (() => void) | undefined;
    init().then((fn) => { cleanup = fn; });

    return () => {
      mounted = false;
      cleanup?.();
    };
  }, []);

  const passwordError = passwordTouched ? validatePassword(password) : null;
  const confirmError = confirmTouched
    ? (!confirmPassword ? 'Please confirm your password.' : confirmPassword !== password ? 'Passwords do not match.' : null)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPasswordTouched(true);
    setConfirmTouched(true);

    const pwErr = validatePassword(password);
    if (pwErr) { setError(pwErr); return; }
    if (!confirmPassword) { setError('Please confirm your password.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }

    setIsSubmitting(true);
    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;
      setSuccess(true);
      setTimeout(async () => {
        await supabase.auth.signOut();
        router.replace('/sign-in');
      }, 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update password. Please try again.';
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center gap-3 mb-8">
          <AppLogo size={36} iconName="ScaleIcon" />
          <span className="font-display font-900 text-xl text-navy-900">
            Court<span className="text-gold-500">Craft</span>
          </span>
        </div>

        {success ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-green-50 border border-green-200">
              <Icon name="CheckCircleIcon" size={20} className="text-green-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-700 text-green-700">Password updated!</p>
                <p className="text-xs text-green-600 mt-0.5">Redirecting you to sign in…</p>
              </div>
            </div>
            <Link href="/sign-in" className="text-center text-xs text-gold-600 hover:text-gold-700 font-700 py-2">
              Go to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            <div>
              <h2 className="font-display font-900 text-2xl text-navy-900 mb-1">Set New Password</h2>
              <p className="text-sm text-navy-500">Choose a strong password for your account.</p>
            </div>

            {error && (
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-red-50 border border-red-200">
                <Icon name="ExclamationCircleIcon" size={16} className="text-red-500 flex-shrink-0" />
                <p className="text-xs text-red-600">{error}</p>
              </div>
            )}

            {/* New Password */}
            <div>
              <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>New Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min. 8 characters, 1 uppercase, 1 number"
                  className={`input-light pr-11 ${passwordError ? 'border-red-400 focus:border-red-400' : ''}`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setPasswordTouched(true)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600 p-1"
                >
                  <Icon name={showPassword ? 'EyeSlashIcon' : 'EyeIcon'} size={16} />
                </button>
              </div>
              <PasswordStrengthBar password={password} />
              {passwordError && (
                <p className="flex items-center gap-1 mt-1.5 text-xs text-red-400">
                  <Icon name="ExclamationCircleIcon" size={12} className="flex-shrink-0" />
                  {passwordError}
                </p>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Repeat your password"
                  className={`input-light pr-11 ${confirmError ? 'border-red-400 focus:border-red-400' : ''}`}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => setConfirmTouched(true)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600 p-1"
                >
                  <Icon name={showConfirm ? 'EyeSlashIcon' : 'EyeIcon'} size={16} />
                </button>
                {confirmTouched && !confirmError && confirmPassword && (
                  <Icon name="CheckCircleIcon" size={16} className="absolute right-10 top-1/2 -translate-y-1/2 text-green-500" />
                )}
              </div>
              {confirmError && (
                <p className="flex items-center gap-1 mt-1.5 text-xs text-red-400">
                  <Icon name="ExclamationCircleIcon" size={12} className="flex-shrink-0" />
                  {confirmError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-gold justify-center py-4 disabled:opacity-50 w-full"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                  Updating…
                </>
              ) : (
                <>
                  <Icon name="LockClosedIcon" size={18} className="text-navy-900" />
                  Update Password
                </>
              )}
            </button>

            <Link href="/sign-in" className="text-center text-xs text-navy-400 hover:text-gold-600 py-1">
              ← Back to Sign In
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
