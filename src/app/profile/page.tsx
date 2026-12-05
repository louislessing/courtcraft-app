'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/AppIcon';
import Header from '@/components/Header';
import { useAuth } from '@/contexts/AuthContext';
import { createClient } from '@/lib/supabase/client';
import { formatDateShort } from '@/lib/dateUtils';

type ProfileTab = 'account' | 'password' | 'notifications' | 'integrations';

interface AccountForm {
  fullName: string;
  email: string;
  phone: string;
  country: string;
}

interface PasswordForm {
  newPassword: string;
  confirmPassword: string;
}

interface NotificationPrefs {
  courtDateReminders: boolean;
  documentUpdates: boolean;
  caseActivity: boolean;
  aiInsights: boolean;
  marketingEmails: boolean;
  securityAlerts: boolean;
  emailDigest: boolean;
}

interface SubscriptionData {
  status: string;
  amount: number;
  currency: string;
  trial_end: string | null;
  current_period_end: string | null;
  stripe_subscription_id: string | null;
}

const COUNTRIES: { value: string; label: string }[] = [
  { value: 'GB', label: 'United Kingdom' },
  { value: 'IE', label: 'Ireland' },
  { value: 'US', label: 'United States' },
  { value: 'CA', label: 'Canada' },
  { value: 'AU', label: 'Australia' },
  { value: 'NZ', label: 'New Zealand' },
];

const TABS: { id: ProfileTab; label: string; icon: string }[] = [
  { id: 'account', label: 'Account', icon: 'UserCircleIcon' },
  { id: 'password', label: 'Password', icon: 'LockClosedIcon' },
  { id: 'notifications', label: 'Notifications', icon: 'BellIcon' },
  { id: 'integrations', label: 'Integrations', icon: 'PuzzlePieceIcon' },
];

const NOTIF_TOGGLES: { key: keyof NotificationPrefs; label: string; desc: string; icon: string }[] = [
  { key: 'courtDateReminders', label: 'Court Date Reminders', desc: 'Get notified before upcoming hearings', icon: 'CalendarDaysIcon' },
  { key: 'documentUpdates',    label: 'Document Updates',     desc: 'Alerts when documents are modified', icon: 'DocumentTextIcon' },
  { key: 'caseActivity',       label: 'Case Activity',        desc: 'Updates on your active cases', icon: 'FolderOpenIcon' },
  { key: 'aiInsights',         label: 'AI Insights',          desc: 'Periodic AI-generated case insights', icon: 'SparklesIcon' },
  { key: 'securityAlerts',     label: 'Security Alerts',      desc: 'Login and account security notifications', icon: 'ShieldCheckIcon' },
  { key: 'emailDigest',        label: 'Weekly Digest',        desc: 'Weekly summary of your case activity', icon: 'EnvelopeIcon' },
  { key: 'marketingEmails',    label: 'Product Updates',      desc: 'News and feature announcements', icon: 'MegaphoneIcon' },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<ProfileTab>('account');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [subLoading, setSubLoading] = useState(true);

  const [accountForm, setAccountForm] = useState<AccountForm>({
    fullName: '',
    email: '',
    phone: '',
    country: 'GB',
  });

  const [passwordForm, setPasswordForm] = useState<PasswordForm>({
    newPassword: '',
    confirmPassword: '',
  });

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>({
    courtDateReminders: true,
    documentUpdates: true,
    caseActivity: true,
    aiInsights: false,
    marketingEmails: false,
    securityAlerts: true,
    emailDigest: true,
  });

  // Redirect unauthenticated users
  useEffect(() => {
    if (!loading && !user) {
      router.replace('/sign-in?redirect=/profile');
    }
  }, [user, loading, router]);

  // Prefetch sibling routes so the in-page links navigate instantly
  useEffect(() => {
    try {
      router.prefetch('/dashboard');
      router.prefetch('/subscription');
    } catch {
      // ignore
    }
  }, [router]);

  // Populate form from auth context — render immediately, no full-page spinner
  useEffect(() => {
    if (!user) return;
    setAccountForm({
      fullName: user.user_metadata?.full_name || profile?.full_name || '',
      email: user.email || '',
      phone: user.user_metadata?.phone || profile?.phone || '',
      country: user.user_metadata?.country || profile?.country || 'GB',
    });
    const storedNotifPrefs = profile?.notification_preferences || user.user_metadata?.notification_preferences;
    if (storedNotifPrefs) {
      setNotifPrefs((prev) => ({ ...prev, ...storedNotifPrefs }));
    }
  }, [user, profile]);

  const loadSubscription = useCallback(async () => {
    if (!user) return;
    setSubLoading(true);
    try {
      const { data } = await supabase
        .from('subscriptions')
        .select('status, amount, currency, trial_end, current_period_end, stripe_subscription_id')
        .eq('user_id', user.id)
        .maybeSingle();
      setSubscription(data as SubscriptionData | null);
    } catch {
      setSubscription(null);
    } finally {
      setSubLoading(false);
    }
  }, [user, supabase]);

  useEffect(() => {
    if (user) loadSubscription();
  }, [user, loadSubscription]);

  const showFeedback = (msg: string, isError = false) => {
    if (isError) {
      setSaveError(msg);
      setSaveSuccess('');
    } else {
      setSaveSuccess(msg);
      setSaveError('');
    }
    window.setTimeout(() => {
      setSaveSuccess('');
      setSaveError('');
    }, 4000);
  };

  const handleAccountSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      // Auth user_metadata is the source of truth for the phone number — it is
      // writable from the client without any schema change, so the value always
      // persists and reloads even if the user_profiles column is absent.
      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: accountForm.fullName,
          country: accountForm.country,
          phone: accountForm.phone,
        },
      });
      if (error) throw error;

      // Mirror to user_profiles for server-side access. Best-effort: older
      // databases may not yet have the phone/notification columns, so a failure
      // here must not block the save or report a false error.
      const { error: profileError } = await supabase.from('user_profiles').upsert({
        id: user.id,
        full_name: accountForm.fullName,
        phone: accountForm.phone,
        country: accountForm.country,
      });
      if (profileError) {
        console.warn('user_profiles upsert (phone) skipped:', profileError.message);
      }

      showFeedback('Profile updated successfully.');
    } catch (err: any) {
      showFeedback(err?.message || 'Failed to save profile.', true);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async () => {
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showFeedback('Passwords do not match.', true);
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      showFeedback('Password must be at least 8 characters.', true);
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: passwordForm.newPassword });
      if (error) throw error;
      setPasswordForm({ newPassword: '', confirmPassword: '' });
      showFeedback('Password updated successfully.');
    } catch (err: any) {
      showFeedback(err?.message || 'Failed to update password.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleNotifSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: { notification_preferences: notifPrefs },
      });
      if (error) throw error;

      const { error: profileError } = await supabase.from('user_profiles').upsert({
        id: user.id,
        notification_preferences: notifPrefs,
      });
      if (profileError) {
        console.warn('user_profiles upsert (notifications) skipped:', profileError.message);
      }
      showFeedback('Notification preferences saved.');
    } catch (err: any) {
      showFeedback(err?.message || 'Failed to save preferences.', true);
    } finally {
      setSaving(false);
    }
  };

  const getInitials = () => {
    const name = accountForm.fullName || accountForm.email || '';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';
  };

  const formatDate = (dateStr: string | null) => (dateStr ? formatDateShort(dateStr) : 'N/A');

  const statusChip = (status: string) => {
    const map: Record<string, { label: string; cls: string }> = {
      active:    { label: 'Active',    cls: 'text-green-700 bg-green-50 border-green-200' },
      trialing:  { label: 'Trial',     cls: 'text-blue-700 bg-blue-50 border-blue-200' },
      past_due:  { label: 'Past Due',  cls: 'text-amber-700 bg-amber-50 border-amber-200' },
      canceled:  { label: 'Cancelled', cls: 'text-red-700 bg-red-50 border-red-200' },
      cancelled: { label: 'Cancelled', cls: 'text-red-700 bg-red-50 border-red-200' },
    };
    const c = map[status] || { label: status || 'Unknown', cls: 'text-gray-700 bg-gray-50 border-gray-200' };
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-700 border ${c.cls}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-current" />
        {c.label}
      </span>
    );
  };

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-gray-50 to-white"
      style={{ paddingTop: 'var(--banner-height, 0px)' }}
    >
      <Header />

      <main
        className="max-w-5xl mx-auto px-4 sm:px-6 pb-16"
        style={{ paddingTop: 'clamp(96px, 14vw, 132px)' }}
      >
        {/* Feedback Banner */}
        {(saveSuccess || saveError) && (
          <div
            role="status"
            aria-live="polite"
            className={`mb-6 px-5 py-3 rounded-xl border text-sm font-display font-700 flex items-center gap-2 ${
              saveSuccess
                ? 'bg-green-50 border-green-200 text-green-700' :'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            <Icon name={saveSuccess ? 'CheckCircleIcon' : 'ExclamationCircleIcon'} size={16} />
            {saveSuccess || saveError}
          </div>
        )}

        {/* Profile Hero */}
        <section className="surface-card rounded-2xl p-6 sm:p-7 mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="w-20 h-20 rounded-2xl bg-gold-500/15 border-2 border-gold-500/60 flex items-center justify-center flex-shrink-0">
            <span className="font-display font-900 text-2xl text-gold-700">{getInitials()}</span>
          </div>
          <div className="flex-1 min-w-0">
            {loading && !user ? (
              <>
                <div className="h-6 w-48 rounded-md bg-gray-100 animate-pulse mb-2" />
                <div className="h-4 w-64 rounded-md bg-gray-100 animate-pulse" />
              </>
            ) : (
              <>
                <h1 className="font-display font-800 text-xl sm:text-2xl text-navy-900 truncate">
                  {accountForm.fullName || 'Your Name'}
                </h1>
                <p className="text-gray-500 text-sm mt-1 truncate">{accountForm.email}</p>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  {profile?.email_verified ? (
                    <span className="flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                      <Icon name="CheckBadgeIcon" size={12} />
                      Verified
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                      <Icon name="ExclamationTriangleIcon" size={12} />
                      Unverified
                    </span>
                  )}
                  <span className="text-xs text-gray-500">
                    Member since {user?.created_at ? formatDate(user.created_at) : '—'}
                  </span>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 sm:self-start">
            <Link
              href="/dashboard"
              prefetch
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-navy-900/10 text-navy-700 hover:border-gold-500 hover:text-gold-700 text-xs font-700 transition-colors"
            >
              <Icon name="Squares2X2Icon" size={14} />
              Dashboard
            </Link>
            <Link
              href="/subscription"
              prefetch
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-navy-900/10 text-navy-700 hover:border-gold-500 hover:text-gold-700 text-xs font-700 transition-colors"
            >
              <Icon name="CreditCardIcon" size={14} />
              Subscription
            </Link>
          </div>
        </section>

        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6 overflow-x-auto -mx-1 px-1 pb-1">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border font-display font-700 text-xs tracking-wide uppercase whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-gold-500/15 border-gold-500/45 text-gold-700' :'bg-white border-gray-200 text-gray-600 hover:text-navy-900 hover:border-gray-300'
                }`}
                aria-pressed={isActive}
              >
                <Icon name={tab.icon} size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ACCOUNT */}
        {activeTab === 'account' && (
          <section className="surface-card rounded-2xl p-6 sm:p-8">
            <header className="flex items-center gap-3 mb-7">
              <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center">
                <Icon name="UserCircleIcon" size={20} className="text-gold-600" />
              </div>
              <div>
                <h2 className="font-display font-800 text-base text-navy-900">Account Details</h2>
                <p className="text-gray-500 text-xs">Update your personal information</p>
              </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  value={accountForm.fullName}
                  onChange={(e) => setAccountForm({ ...accountForm, fullName: e.target.value })}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-navy-900 text-sm focus:outline-none focus:border-gold-500 transition-colors"
                  placeholder="Your full name"
                />
              </div>

              <div>
                <label className="block font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={accountForm.email}
                    disabled
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-500 text-sm cursor-not-allowed pr-10"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {profile?.email_verified ? (
                      <Icon name="CheckBadgeIcon" size={16} className="text-green-500" />
                    ) : (
                      <Icon name="ExclamationTriangleIcon" size={16} className="text-amber-500" />
                    )}
                  </div>
                </div>
                <p className="text-gray-500 text-xs mt-1.5">Email is managed via authentication</p>
              </div>

              <div>
                <label className="block font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={accountForm.phone}
                  onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-navy-900 text-sm focus:outline-none focus:border-gold-500 transition-colors"
                  placeholder="+44 7700 000000"
                />
              </div>

              <div>
                <label className="block font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-2">
                  Country
                </label>
                <select
                  value={accountForm.country}
                  onChange={(e) => setAccountForm({ ...accountForm, country: e.target.value })}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-navy-900 text-sm focus:outline-none focus:border-gold-500 transition-colors"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-7 flex justify-end">
              <button
                onClick={handleAccountSave}
                disabled={saving}
                className="btn-gold text-xs py-3 px-8 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                    Saving…
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Icon name="CheckIcon" size={14} />
                    Save Changes
                  </span>
                )}
              </button>
            </div>
          </section>
        )}

        {/* PASSWORD */}
        {activeTab === 'password' && (
          <section className="surface-card rounded-2xl p-6 sm:p-8">
            <header className="flex items-center gap-3 mb-7">
              <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center">
                <Icon name="LockClosedIcon" size={20} className="text-gold-600" />
              </div>
              <div>
                <h2 className="font-display font-800 text-base text-navy-900">Change Password</h2>
                <p className="text-gray-500 text-xs">Keep your account secure with a strong password</p>
              </div>
            </header>

            <div className="max-w-md space-y-5">
              <div>
                <label className="block font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-2">
                  New Password
                </label>
                <input
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-navy-900 text-sm focus:outline-none focus:border-gold-500 transition-colors"
                  placeholder="Min. 8 characters"
                  autoComplete="new-password"
                />
              </div>

              <div>
                <label className="block font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-2">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-navy-900 text-sm focus:outline-none focus:border-gold-500 transition-colors"
                  placeholder="Repeat new password"
                  autoComplete="new-password"
                />
                {passwordForm.confirmPassword && passwordForm.newPassword !== passwordForm.confirmPassword && (
                  <p className="text-red-600 text-xs mt-1.5 flex items-center gap-1">
                    <Icon name="ExclamationCircleIcon" size={12} />
                    Passwords do not match
                  </p>
                )}
              </div>

              {passwordForm.newPassword && (
                <div>
                  <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-2">
                    Password Strength
                  </p>
                  <div className="flex gap-1">
                    {[8, 12, 16, 20].map((len, i) => (
                      <div
                        key={i}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          passwordForm.newPassword.length >= len
                            ? i < 1 ? 'bg-red-400' : i < 2 ? 'bg-amber-400' : i < 3 ? 'bg-blue-400' : 'bg-green-500' :'bg-gray-200'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-gray-500 text-xs mt-1">
                    {passwordForm.newPassword.length < 8 ? 'Too short' :
                     passwordForm.newPassword.length < 12 ? 'Weak' :
                     passwordForm.newPassword.length < 16 ? 'Fair' :
                     passwordForm.newPassword.length < 20 ? 'Strong' : 'Very strong'}
                  </p>
                </div>
              )}

              <div className="pt-2">
                <button
                  onClick={handlePasswordChange}
                  disabled={saving || !passwordForm.newPassword || passwordForm.newPassword !== passwordForm.confirmPassword}
                  className="btn-gold text-xs py-3 px-8 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {saving ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                      Updating…
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Icon name="LockClosedIcon" size={14} />
                      Update Password
                    </span>
                  )}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* NOTIFICATIONS */}
        {activeTab === 'notifications' && (
          <section className="surface-card rounded-2xl p-6 sm:p-8">
            <header className="flex items-center gap-3 mb-7">
              <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center">
                <Icon name="BellIcon" size={20} className="text-gold-600" />
              </div>
              <div>
                <h2 className="font-display font-800 text-base text-navy-900">Notification Preferences</h2>
                <p className="text-gray-500 text-xs">Control which alerts and emails you receive</p>
              </div>
            </header>

            <div className="space-y-3">
              {NOTIF_TOGGLES.map((toggle) => (
                <div
                  key={toggle.key}
                  className="flex items-center justify-between p-4 rounded-xl bg-white border border-gray-200 hover:border-gray-300 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center flex-shrink-0">
                      <Icon name={toggle.icon} size={16} className="text-gray-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-700 text-sm text-navy-900 truncate">{toggle.label}</p>
                      <p className="text-gray-500 text-xs truncate">{toggle.desc}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setNotifPrefs({ ...notifPrefs, [toggle.key]: !notifPrefs[toggle.key] })}
                    className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${
                      notifPrefs[toggle.key] ? 'bg-gold-500' : 'bg-gray-300'
                    }`}
                    aria-pressed={notifPrefs[toggle.key]}
                    aria-label={`Toggle ${toggle.label}`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        notifPrefs[toggle.key] ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-7 flex justify-end">
              <button
                onClick={handleNotifSave}
                disabled={saving}
                className="btn-gold text-xs py-3 px-8 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                    Saving…
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Icon name="CheckIcon" size={14} />
                    Save Preferences
                  </span>
                )}
              </button>
            </div>
          </section>
        )}

        {/* INTEGRATIONS */}
        {activeTab === 'integrations' && (
          <section className="space-y-4">
            <header className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center">
                <Icon name="PuzzlePieceIcon" size={20} className="text-gold-600" />
              </div>
              <div>
                <h2 className="font-display font-800 text-base text-navy-900">Connected Integrations</h2>
                <p className="text-gray-500 text-xs">Status of your connected services and subscriptions</p>
              </div>
            </header>

            {/* Stripe */}
            <article className="surface-card rounded-2xl p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center flex-shrink-0">
                    <Icon name="CreditCardIcon" size={22} className="text-indigo-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-800 text-sm text-navy-900">Stripe Payments</p>
                    <p className="text-gray-500 text-xs mt-0.5">Subscription billing and payment processing</p>
                  </div>
                </div>
                <span className="flex items-center gap-1.5 text-xs font-700 px-3 py-1 rounded-full border text-green-700 bg-green-50 border-green-200 flex-shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  Connected
                </span>
              </div>

              <div className="mt-5 pt-5 border-t border-gray-100">
                {subLoading ? (
                  <div className="flex items-center gap-2 text-gray-500 text-sm">
                    <span className="w-4 h-4 border-2 border-gray-200 border-t-gold-500 rounded-full animate-spin" />
                    Loading subscription…
                  </div>
                ) : subscription ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">Status</p>
                      {statusChip(subscription.status)}
                    </div>
                    <div>
                      <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">Plan</p>
                      <p className="text-navy-900 text-sm font-display font-700">
                        {subscription.currency} {Number(subscription.amount ?? 0).toFixed(2)}/mo
                      </p>
                    </div>
                    <div>
                      <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">
                        {subscription.status === 'trialing' ? 'Trial Ends' : 'Renews'}
                      </p>
                      <p className="text-navy-900 text-sm font-display font-700">
                        {formatDate(subscription.status === 'trialing' ? subscription.trial_end : subscription.current_period_end)}
                      </p>
                    </div>
                    <div>
                      <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">Subscription ID</p>
                      <p className="text-gray-500 text-xs font-mono truncate">
                        {subscription.stripe_subscription_id ? subscription.stripe_subscription_id.slice(0, 20) + '…' : 'N/A'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <p className="text-gray-500 text-sm">No active subscription found.</p>
                    <Link href="/subscription" prefetch className="btn-gold text-xs py-2 px-5">
                      <Icon name="SparklesIcon" size={13} />
                      View Plans
                    </Link>
                  </div>
                )}
              </div>
            </article>

            {/* OpenAI */}
            <article className="surface-card rounded-2xl p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center flex-shrink-0">
                    <Icon name="SparklesIcon" size={22} className="text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-800 text-sm text-navy-900">OpenAI (GPT-4o)</p>
                    <p className="text-gray-500 text-xs mt-0.5">AI Legal Assistant powering your case analysis</p>
                  </div>
                </div>
                <span className="flex items-center gap-1.5 text-xs font-700 px-3 py-1 rounded-full border text-green-700 bg-green-50 border-green-200 flex-shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  Active
                </span>
              </div>

              <div className="mt-5 pt-5 border-t border-gray-100">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">Model</p>
                    <p className="text-navy-900 text-sm font-display font-700">GPT-4o</p>
                  </div>
                  <div>
                    <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">Integration</p>
                    <p className="text-navy-900 text-sm font-display font-700">API Route (Secure)</p>
                  </div>
                  <div>
                    <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">Specialisation</p>
                    <p className="text-navy-900 text-sm font-display font-700">UK Family Law</p>
                  </div>
                </div>
                <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-emerald-700 text-xs flex items-center gap-2">
                    <Icon name="ShieldCheckIcon" size={13} />
                    API key is securely stored server-side and never exposed to the browser.
                  </p>
                </div>
              </div>
            </article>

            {/* Supabase */}
            <article className="surface-card rounded-2xl p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center flex-shrink-0">
                    <Icon name="CircleStackIcon" size={22} className="text-teal-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-800 text-sm text-navy-900">Supabase Database</p>
                    <p className="text-gray-500 text-xs mt-0.5">Authentication, database, and real-time subscriptions</p>
                  </div>
                </div>
                <span className="flex items-center gap-1.5 text-xs font-700 px-3 py-1 rounded-full border text-green-700 bg-green-50 border-green-200 flex-shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                  Live
                </span>
              </div>

              <div className="mt-5 pt-5 border-t border-gray-100">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">Auth Status</p>
                    <p className="text-navy-900 text-sm font-display font-700">
                      {user ? 'Authenticated' : 'Not authenticated'}
                    </p>
                  </div>
                  <div>
                    <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">User ID</p>
                    <p className="text-gray-500 text-xs font-mono truncate">
                      {user?.id ? `${user.id.slice(0, 20)}…` : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="font-display font-700 text-[11px] text-gray-500 uppercase tracking-widest mb-1">Last Sign In</p>
                    <p className="text-navy-900 text-sm font-display font-700">
                      {user?.last_sign_in_at ? formatDate(user.last_sign_in_at) : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>
            </article>
          </section>
        )}
      </main>
    </div>
  );
}
