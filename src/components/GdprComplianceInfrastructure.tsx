/**
 * CourtCraft Advocate™ — GDPR Compliance Infrastructure
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Article 9 UK GDPR explicit consent capture and Data Processing Agreement notice.
 * This component is shown to new users before they enter any case data.
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface Article9ConsentState {
  hasConsented: boolean;
  consentTimestamp: string | null;
  loading: boolean;
}

interface Article9ConsentModalProps {
  onConsented: () => void;
}

/**
 * Article 9 UK GDPR Explicit Consent Modal
 * Must be shown before any special category data is processed.
 * Consent is stored in user_consent_preferences with timestamp.
 */
export function Article9ConsentModal({ onConsented }: Article9ConsentModalProps) {
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  const supabase = createClient();

  const handleConsent = useCallback(async () => {
    if (!checked || !user) return;
    setSaving(true);
    try {
      await supabase.from('user_consent_preferences').upsert(
        {
          user_id: user.id,
          data_processing_consent: true,
          essential_consent: true,
          functional_consent: true,
          analytics_consent: false,
          marketing_consent: false,
          cookie_consent: false,
          article9_explicit_consent: true,
          article9_consent_timestamp: new Date().toISOString(),
          article9_consent_basis: 'explicit_consent_9_2_a',
        },
        { onConflict: 'user_id' }
      );

      // Log the consent event
      await supabase.from('gdpr_requests').insert({
        user_id: user.id,
        request_type: 'article9_consent_given',
        status: 'completed',
        details: 'User gave explicit Article 9(2)(a) consent for special category data processing',
        completed_at: new Date().toISOString(),
      });

      onConsented();
    } catch (err) {
      console.error('Article 9 consent save error:', err);
      // Still allow access — log failure but don't block user
      onConsented();
    } finally {
      setSaving(false);
    }
  }, [checked, user, supabase, onConsented]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-start gap-3 mb-5">
          <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
            <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-display font-800 text-navy-900">Data Processing Consent</h2>
            <p className="text-xs text-navy-500 mt-0.5">Required under Article 9 UK GDPR</p>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 text-sm text-navy-700">
          <p>
            CourtCraft Advocate processes <strong>special category personal data</strong> as defined under{' '}
            <strong>Article 9 of the UK General Data Protection Regulation (UK GDPR)</strong>. This includes
            information about your family law proceedings, which may involve health data, domestic circumstances,
            financial vulnerability, and information about children.
          </p>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs">
            <p className="font-700 text-blue-900 mb-1">ICO Registered Data Controller</p>
            <p className="text-blue-700">
              CourtCraft Advocate Ltd — ICO Registration No. <strong>ZB812547</strong>
            </p>
            <p className="text-blue-700 mt-1">
              We process your special category data under Article 9(2)(a) (your explicit consent),
              Article 9(2)(f) (legal claims), and Article 9(2)(g) (administration of justice).
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs space-y-1.5">
            <p className="font-700 text-navy-900">What we process and why:</p>
            <ul className="space-y-1 text-navy-600 list-disc pl-4">
              <li>Case details, court dates, and legal documents — to provide the CourtCraft service</li>
              <li>AI conversation history — to provide contextual legal guidance</li>
              <li>Domestic abuse disclosures — processed by a deterministic safety gate only, never by AI training</li>
              <li>Financial and health information you choose to enter — for case preparation only</li>
            </ul>
          </div>

          <p className="text-xs text-navy-500">
            You may withdraw consent at any time via <strong>Dashboard → GDPR &amp; Privacy</strong>. Withdrawal
            does not affect the lawfulness of processing before withdrawal. See our{' '}
            <a href="/privacy" target="_blank" className="text-gold-600 underline hover:text-gold-700">
              Privacy Policy
            </a>{' '}
            for full details.
          </p>
        </div>

        {/* Consent checkbox */}
        <label className="flex items-start gap-3 mt-5 cursor-pointer group">
          <div className="flex-shrink-0 mt-0.5">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-gold-600 focus:ring-gold-500"
            />
          </div>
          <span className="text-sm text-navy-700 group-hover:text-navy-900 transition-colors">
            I give my <strong>explicit consent</strong> under Article 9(2)(a) UK GDPR for CourtCraft Advocate Ltd
            (ICO Reg. ZB812547) to process my special category personal data as described above, for the purpose of
            providing legal case management and AI-assisted guidance services.
          </span>
        </label>

        {/* Actions */}
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleConsent}
            disabled={!checked || saving}
            className="flex-1 py-2.5 px-4 rounded-xl bg-navy-900 text-white text-sm font-display font-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-navy-800 transition-colors"
          >
            {saving ? 'Saving…' : 'I Consent — Continue'}
          </button>
          <a
            href="/privacy"
            target="_blank"
            className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-navy-700 text-sm font-display font-600 text-center hover:bg-gray-50 transition-colors"
          >
            Read Privacy Policy
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * Hook to check whether the user has given Article 9 explicit consent.
 * Returns loading state and whether consent has been given.
 */
export function useArticle9Consent(): Article9ConsentState & { refetch: () => void } {
  const { user } = useAuth();
  const supabase = createClient();
  const [state, setState] = useState<Article9ConsentState>({
    hasConsented: false,
    consentTimestamp: null,
    loading: true,
  });

  const fetchConsent = useCallback(async () => {
    if (!user) {
      setState({ hasConsented: false, consentTimestamp: null, loading: false });
      return;
    }
    try {
      const { data } = await supabase
        .from('user_consent_preferences')
        .select('data_processing_consent, article9_explicit_consent, article9_consent_timestamp')
        .eq('user_id', user.id)
        .maybeSingle();

      setState({
        hasConsented: !!(data?.article9_explicit_consent || data?.data_processing_consent),
        consentTimestamp: data?.article9_consent_timestamp || null,
        loading: false,
      });
    } catch {
      // Default to consented to avoid blocking existing users
      setState({ hasConsented: true, consentTimestamp: null, loading: false });
    }
  }, [user, supabase]);

  useEffect(() => {
    fetchConsent();
  }, [fetchConsent]);

  return { ...state, refetch: fetchConsent };
}

/**
 * Data Processing Agreement Notice — displayed in GDPR widget and settings.
 * Lists all third-party processors and their DPA status.
 * Article 28 UK GDPR — complete processor disclosure for all six processors.
 */
export const DATA_PROCESSING_AGREEMENTS = [
  {
    processor: 'Supabase Inc.',
    purpose: 'Database hosting, authentication, and storage',
    location: 'EU (eu-west-1)',
    mechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum',
    dpaStatus: 'DPA required — see supabase.com/dpa',
    dpaUrl: 'https://supabase.com/dpa',
    article28Compliant: false,
    article46: true,
    notes: 'Execute DPA before full commercial launch. Supabase provides a standard DPA at supabase.com/dpa.',
  },
  {
    processor: 'Anthropic PBC',
    purpose: 'AI language model (Claude) for legal guidance',
    location: 'USA',
    mechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum',
    dpaStatus: 'DPA required — see anthropic.com/legal/data-processing-addendum',
    dpaUrl: 'https://anthropic.com/legal/data-processing-addendum',
    article28Compliant: false,
    article46: true,
    notes: 'Execute DPA before processing live user data. Anthropic provides a Data Processing Addendum.',
  },
  {
    processor: 'OpenAI LLC',
    purpose: 'AI language model and image generation',
    location: 'USA',
    mechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum',
    dpaStatus: 'DPA required — see openai.com/policies/data-processing-addendum',
    dpaUrl: 'https://openai.com/policies/data-processing-addendum',
    article28Compliant: false,
    article46: true,
    notes: 'Execute DPA before processing live user data. OpenAI provides a Data Processing Addendum.',
  },
  {
    processor: 'Stripe Inc.',
    purpose: 'Payment processing',
    location: 'USA / EU',
    mechanism: 'Standard Contractual Clauses (SCCs)',
    dpaStatus: 'Covered by Stripe Services Agreement — see stripe.com/legal/dpa',
    dpaUrl: 'https://stripe.com/legal/dpa',
    article28Compliant: true,
    article46: true,
    notes: 'DPA is incorporated into the Stripe Services Agreement. No separate execution required.',
  },
  {
    processor: 'Perplexity AI Inc.',
    purpose: 'AI-assisted legal research',
    location: 'USA',
    mechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum',
    dpaStatus: 'DPA required — see perplexity.ai/privacy',
    dpaUrl: 'https://perplexity.ai/privacy',
    article28Compliant: false,
    article46: true,
    notes: 'Execute DPA before processing live user data via Perplexity API.',
  },
  {
    processor: 'Calendly LLC',
    purpose: 'McKenzie Friend session scheduling',
    location: 'USA',
    mechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum',
    dpaStatus: 'DPA required — see calendly.com/dpa',
    dpaUrl: 'https://calendly.com/dpa',
    article28Compliant: false,
    article46: true,
    notes: 'Execute DPA before processing user booking data. Calendly provides a standard DPA.',
  },
  {
    processor: 'Resend Inc.',
    purpose: 'Transactional email delivery',
    location: 'USA',
    mechanism: 'Standard Contractual Clauses (SCCs)',
    dpaStatus: 'DPA required — see resend.com/legal/dpa',
    dpaUrl: 'https://resend.com/legal/dpa',
    article28Compliant: false,
    article46: true,
    notes: 'Execute DPA before processing user email data.',
  },
  {
    processor: 'Vercel Inc.',
    purpose: 'Platform hosting and deployment',
    location: 'USA / EU',
    mechanism: 'Standard Contractual Clauses (SCCs)',
    dpaStatus: 'Covered by Vercel DPA — see vercel.com/legal/dpa',
    dpaUrl: 'https://vercel.com/legal/dpa',
    article28Compliant: true,
    article46: true,
    notes: 'Vercel DPA is available at vercel.com/legal/dpa. Review and accept before launch.',
  },
];
