'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { createClient } from '@/lib/supabase/client';
import { isDemoEmail } from '@/lib/demo-accounts';

export interface TrialStatus {
  isLoading: boolean;
  isInTrial: boolean;
  trialExpired: boolean;
  hasActiveSubscription: boolean;
  hasAccess: boolean; // trial OR active subscription
  trialExpiresAt: Date | null;
  trialStartedAt: Date | null;
  msRemaining: number; // milliseconds remaining in trial
  hoursRemaining: number;
  minutesRemaining: number;
  secondsRemaining: number;
  refresh: () => Promise<void>;
}

export function useTrialStatus(): TrialStatus {
  const { user, profile } = useAuth();
  const supabase = createClient();

  const [isLoading, setIsLoading] = useState(true);
  const [trialExpiresAt, setTrialExpiresAt] = useState<Date | null>(null);
  const [trialStartedAt, setTrialStartedAt] = useState<Date | null>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<string>('inactive');
  const [now, setNow] = useState<number>(Date.now());

  const fetchTrialData = useCallback(async () => {
    if (!user?.id) {
      setIsLoading(false);
      return;
    }
    try {
      const { data } = await supabase
        .from('user_profiles')
        .select('trial_expires_at, trial_started_at, subscription_status')
        .eq('id', user.id)
        .single();

      if (data) {
        setTrialExpiresAt(data.trial_expires_at ? new Date(data.trial_expires_at) : null);
        setTrialStartedAt(data.trial_started_at ? new Date(data.trial_started_at) : null);
        setSubscriptionStatus(data.subscription_status || 'inactive');
      }
    } catch {
      // silently fail
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  // Initial fetch
  useEffect(() => {
    fetchTrialData();
  }, [fetchTrialData]);

  // Also sync from profile if available (avoids extra fetch)
  useEffect(() => {
    if (profile) {
      if (profile.trial_expires_at) {
        setTrialExpiresAt(new Date(profile.trial_expires_at));
      }
      if (profile.trial_started_at) {
        setTrialStartedAt(new Date(profile.trial_started_at));
      }
      if (profile.subscription_status) {
        setSubscriptionStatus(profile.subscription_status);
      }
      setIsLoading(false);
    }
  }, [profile]);

  // Live countdown ticker — updates every second
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const hasActiveSubscription = subscriptionStatus === 'active' || isDemoEmail(user?.email || '');
  const msRemaining = trialExpiresAt ? Math.max(0, trialExpiresAt.getTime() - now) : 0;
  const isInTrial = !hasActiveSubscription && msRemaining > 0;
  const trialExpired = !hasActiveSubscription && trialExpiresAt !== null && msRemaining === 0;
  const hasAccess = hasActiveSubscription || isInTrial;

  const totalSeconds = Math.floor(msRemaining / 1000);
  const hoursRemaining = Math.floor(totalSeconds / 3600);
  const minutesRemaining = Math.floor((totalSeconds % 3600) / 60);
  const secondsRemaining = totalSeconds % 60;

  return {
    isLoading,
    isInTrial,
    trialExpired,
    hasActiveSubscription,
    hasAccess,
    trialExpiresAt,
    trialStartedAt,
    msRemaining,
    hoursRemaining,
    minutesRemaining,
    secondsRemaining,
    refresh: fetchTrialData,
  };
}
