'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';
import { createClient } from '@/lib/supabase/client';
import { JURISDICTIONS } from '@/contexts/JurisdictionContext';

interface CaseType {
  id: string;
  label: string;
  description: string;
  icon: string;
  tools: string[];
}

const CASE_TYPES: CaseType[] = [
  {
    id: 'Child Arrangements',
    label: 'Child Arrangements',
    description: 'Disputes about where children live, contact schedules, and parental responsibility',
    icon: 'UserGroupIcon',
    tools: ['AI Legal Assistant', 'Case Management', 'Document Builder', 'Court Filing Tracker'],
  },
  {
    id: 'Financial Remedy',
    label: 'Financial Remedy',
    description: 'Division of assets, maintenance, pension sharing, and financial settlements',
    icon: 'BanknotesIcon',
    tools: ['AI Legal Assistant', 'Document Builder', 'Case Management', 'Templates'],
  },
  {
    id: 'Domestic Abuse',
    label: 'Domestic Abuse & Protection',
    description: 'Non-molestation orders, occupation orders, and protective injunctions',
    icon: 'ShieldCheckIcon',
    tools: ['AI Legal Assistant', 'Document Builder', 'Court Filing Tracker', 'McKenzie Friend'],
  },
  {
    id: 'Divorce',
    label: 'Divorce Proceedings',
    description: 'Divorce applications, decree nisi/absolute, and ancillary relief',
    icon: 'DocumentTextIcon',
    tools: ['AI Legal Assistant', 'Document Builder', 'Templates', 'Case Management'],
  },
  {
    id: 'Other',
    label: 'Other Family Matter',
    description: 'Adoption, special guardianship, care proceedings, or other family law issues',
    icon: 'ScaleIcon',
    tools: ['AI Legal Assistant', 'Document Builder', 'Templates', 'Case Management'],
  },
];

interface Tool {
  name: string;
  description: string;
  icon: string;
  href: string;
  highlight?: boolean;
}

const ALL_TOOLS: Tool[] = [
  {
    name: 'AI Legal Assistant',
    description: 'Get expert legal guidance, draft documents, and analyse your case 24/7',
    icon: 'SparklesIcon',
    href: '/dashboard',
    highlight: true,
  },
  {
    name: 'Case Management',
    description: 'Organise your case timeline, evidence, communications, and key dates',
    icon: 'FolderOpenIcon',
    href: '/case-management',
  },
  {
    name: 'Document Builder',
    description: 'Create court-ready witness statements, position statements, and applications',
    icon: 'DocumentTextIcon',
    href: '/document-builder',
  },
  {
    name: 'Court Filing Tracker',
    description: 'Track all your court submissions, hearing dates, and response deadlines',
    icon: 'ClipboardDocumentListIcon',
    href: '/court-filing-tracker',
  },
  {
    name: 'Templates Library',
    description: 'Access professionally drafted legal templates tailored for litigants in person',
    icon: 'RectangleStackIcon',
    href: '/templates',
  },
  {
    name: 'McKenzie Friend Sessions',
    description: 'Book one-to-one support sessions with an experienced McKenzie Friend',
    icon: 'UserCircleIcon',
    href: '/dashboard',
  },
];

const QUICK_START_ACTIONS = [
  {
    label: 'Ask the AI a question about your case',
    description: 'Start with your most pressing legal question',
    icon: 'SparklesIcon',
    href: '/dashboard',
    cta: 'Open AI Assistant',
  },
  {
    label: 'Set up your case details',
    description: 'Add your case number, court, and key parties',
    icon: 'FolderOpenIcon',
    href: '/case-management',
    cta: 'Go to Case Management',
  },
  {
    label: 'Build your first document',
    description: 'Draft a position statement or witness statement',
    icon: 'DocumentTextIcon',
    href: '/document-builder',
    cta: 'Open Document Builder',
  },
];

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile } = useAuth();
  const supabase = createClient();

  const initialStep = searchParams?.get('step') === '3' ? 3 : 1;
  const [step, setStep] = useState(initialStep);
  const [selectedCaseType, setSelectedCaseType] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>('EW');
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const firstName = profile?.full_name?.split(' ')[0] || user?.user_metadata?.full_name?.split(' ')[0] || 'there';

  useEffect(() => {
    if (profile && profile.onboarding_completed && searchParams?.get('step') !== '3') {
      router.replace('/dashboard');
    }
  }, [profile, router, searchParams]);

  useEffect(() => {
    if (profile?.onboarding_case_type && !selectedCaseType) {
      setSelectedCaseType(profile.onboarding_case_type);
    }
  }, [profile, selectedCaseType]);

  useEffect(() => {
    if (step === 4 && user) {
      const supabaseClient = createClient();
      supabaseClient
        .from('user_profiles')
        .update({
          onboarding_completed: true,
          onboarding_case_type: selectedCaseType || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id)
        .then(({ error: updateErr }) => {
          if (updateErr) console.error('Failed to mark onboarding_completed:', updateErr);
        });
    }
  }, [step, user, selectedCaseType]);

  const handleCaseTypeNext = () => {
    if (!selectedCaseType) return;
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJurisdictionNext = async () => {
    if (!user) return;
    // Save jurisdiction to Supabase
    try {
      const country = JURISDICTIONS.find((c) => c.code === selectedCountry);
      const region = selectedRegion
        ? country?.regions.find((r) => r.code === selectedRegion)
        : null;
      await supabase.from('user_jurisdictions').upsert(
        {
          user_id: user.id,
          country_code: country?.code || 'EW',
          country_name: country?.name || 'England & Wales',
          region_code: region?.code || null,
          region_name: region?.name || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    } catch {
      // non-critical
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToolsNext = async () => {
    if (!user) return;
    await supabase
      .from('user_profiles')
      .update({
        onboarding_case_type: selectedCaseType || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);
    setStep(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleComplete = async (href: string) => {
    if (!user) return;
    setSaving(true);
    setError('');
    try {
      const { error: updateError } = await supabase
        .from('user_profiles')
        .update({
          onboarding_completed: true,
          onboarding_case_type: selectedCaseType,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);
      if (updateError) throw updateError;
      router.push(href);
    } catch (err: any) {
      setError('Could not save your preferences. Please try again.');
      setSaving(false);
    }
  };

  const selectedCaseData = CASE_TYPES.find((c) => c.id === selectedCaseType);
  const recommendedTools = selectedCaseData
    ? ALL_TOOLS.filter((t) => selectedCaseData.tools.includes(t.name))
    : ALL_TOOLS.slice(0, 4);

  const selectedCountryData = JURISDICTIONS.find((c) => c.code === selectedCountry);
  const totalSteps = 4;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <AppLogo size={32} iconName="ScaleIcon" />
          <span className="font-display font-900 text-xl text-gray-900">
            Court<span className="text-gold-400">Craft</span>
          </span>
        </div>
        {/* Step indicator */}
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4].map((s) => (
            <div key={s} className="flex items-center gap-1.5">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-700 transition-all duration-300 ${
                  s < step
                    ? 'bg-green-500 text-white'
                    : s === step
                    ? 'bg-gold-500 text-white' :'bg-gray-200 text-gray-500'
                }`}
              >
                {s < step ? <Icon name="CheckIcon" size={12} /> : s}
              </div>
              {s < totalSteps && (
                <div className={`w-8 h-px transition-all duration-300 ${s < step ? 'bg-green-500' : 'bg-gray-200'}`} />
              )}
            </div>
          ))}
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-start px-4 py-10 max-w-3xl mx-auto w-full">

        {/* ── STEP 1: Case Type Selection ── */}
        {step === 1 && (
          <div className="w-full space-y-8 animate-fade-in">
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-600 text-xs font-600 mb-2">
                <Icon name="SparklesIcon" size={12} />
                Step 1 of 4 — Personalise Your Experience
              </div>
              <h1 className="font-display font-900 text-3xl sm:text-4xl text-gray-900">
                Welcome, {firstName}! 👋
              </h1>
              <p className="text-gray-500 text-base max-w-lg mx-auto leading-relaxed">
                Tell us about your case so we can tailor CourtCraft to your specific legal situation.
              </p>
            </div>

            {/* ── NON-RESTORATION PRINCIPLE WARNING ── */}
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-5">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center">
                  <Icon name="ExclamationTriangleIcon" size={16} className="text-white" />
                </div>
                <div>
                  <p className="font-700 text-amber-900 text-sm mb-2">
                    ⚠️ Important: Confidentiality Warning — Consumer AI Tools
                  </p>
                  <p className="text-amber-800 text-sm leading-relaxed mb-3">
                    <strong>Using free or consumer AI tools (such as ChatGPT free tier, consumer Claude.ai, Google Gemini free, or similar) to discuss your case constitutes an irreversible confidentiality breach that cannot be restored by any subsequent data protection agreement.</strong>
                  </p>
                  <p className="text-amber-800 text-sm leading-relaxed mb-3">
                    Once your case details — including the names of parties, children, allegations, financial information, or medical history — are submitted to a consumer AI service, that data may be used to train AI models and cannot be deleted or recalled. No Data Processing Agreement (DPA) can undo this disclosure.
                  </p>
                  <p className="text-amber-800 text-sm leading-relaxed">
                    <strong>CourtCraft Advocate is different:</strong> Your data is processed under UK GDPR Article 9 explicit consent, stored in encrypted UK-region infrastructure, and never used to train AI models. You can request full erasure at any time under Article 17.
                  </p>
                  <div className="mt-3 pt-3 border-t border-amber-300">
                    <p className="text-amber-700 text-xs">
                      ICO Registration No. ZB812547 &nbsp;|&nbsp; <a href="/privacy" className="underline hover:text-amber-900">Privacy Policy</a> &nbsp;|&nbsp; <a href="/dpia" className="underline hover:text-amber-900">Data Protection Impact Assessment</a>
                    </p>
                  </div>
                </div>
              </div>
            </div>
            {/* ── END NON-RESTORATION WARNING ── */}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CASE_TYPES.map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setSelectedCaseType(ct.id)}
                  className={`text-left p-4 rounded-2xl border-2 transition-all duration-200 group ${
                    selectedCaseType === ct.id
                      ? 'border-gold-500 bg-gold-500/10' :'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                        selectedCaseType === ct.id ? 'bg-gold-500 text-white' : 'bg-gray-100 text-gray-500 group-hover:bg-gray-200'
                      }`}
                    >
                      <Icon name={ct.icon} size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`font-700 text-sm ${selectedCaseType === ct.id ? 'text-gold-600' : 'text-gray-900'}`}>
                          {ct.label}
                        </p>
                        {selectedCaseType === ct.id && (
                          <div className="w-5 h-5 rounded-full bg-gold-500 flex items-center justify-center flex-shrink-0">
                            <Icon name="CheckIcon" size={10} className="text-white" />
                          </div>
                        )}
                      </div>
                      <p className="text-gray-500 text-xs mt-1 leading-relaxed">{ct.description}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleCaseTypeNext}
                disabled={!selectedCaseType}
                className="btn-gold px-8 py-3 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Continue
                <Icon name="ArrowRightIcon" size={16} className="text-white" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 2: Jurisdiction Selection ── */}
        {step === 2 && (
          <div className="w-full space-y-8 animate-fade-in">
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-600 text-xs font-600 mb-2">
                <Icon name="GlobeAltIcon" size={12} />
                Step 2 of 4 — Your Jurisdiction
              </div>
              <h1 className="font-display font-900 text-3xl sm:text-4xl text-gray-900">
                Where is your case being heard?
              </h1>
              <p className="text-gray-500 text-base max-w-lg mx-auto leading-relaxed">
                CourtCraft adapts its AI guidance, legislation, documents, and legal research to your specific jurisdiction.
              </p>
            </div>

            {/* Country selection */}
            <div>
              <p className="text-xs font-700 text-gray-500 uppercase tracking-wider mb-3">Select Country / Legal System</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {JURISDICTIONS.map((j) => (
                  <button
                    key={j.code}
                    type="button"
                    onClick={() => { setSelectedCountry(j.code); setSelectedRegion(null); }}
                    className={`text-left p-4 rounded-2xl border-2 transition-all duration-200 group ${
                      selectedCountry === j.code
                        ? 'border-gold-500 bg-gold-500/10' :'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-2xl leading-none mt-0.5">{j.flag}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`font-700 text-sm ${selectedCountry === j.code ? 'text-gold-600' : 'text-gray-900'}`}>
                            {j.name}
                          </p>
                          {selectedCountry === j.code && (
                            <div className="w-5 h-5 rounded-full bg-gold-500 flex items-center justify-center flex-shrink-0">
                              <Icon name="CheckIcon" size={10} className="text-white" />
                            </div>
                          )}
                        </div>
                        <p className="text-gray-500 text-xs mt-1 leading-relaxed">{j.legalSystem}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Region selection (if country has regions) */}
            {selectedCountryData && selectedCountryData.regions.length > 0 && (
              <div>
                <p className="text-xs font-700 text-gray-500 uppercase tracking-wider mb-3">
                  Select Region / Court Area <span className="text-gray-400 font-400 normal-case">(optional — helps tailor court-specific guidance)</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRegion(null)}
                    className={`text-left p-3 rounded-xl border-2 transition-all duration-200 ${
                      selectedRegion === null
                        ? 'border-gold-500 bg-gold-500/10' :'border-gray-200 bg-white hover:border-gray-300'
                    }`}
                  >
                    <p className={`font-700 text-xs ${selectedRegion === null ? 'text-gold-600' : 'text-gray-700'}`}>
                      All regions
                    </p>
                  </button>
                  {selectedCountryData.regions.map((r) => (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => setSelectedRegion(r.code)}
                      className={`text-left p-3 rounded-xl border-2 transition-all duration-200 ${
                        selectedRegion === r.code
                          ? 'border-gold-500 bg-gold-500/10' :'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <p className={`font-700 text-xs ${selectedRegion === r.code ? 'text-gold-600' : 'text-gray-700'}`}>
                        {r.name}
                      </p>
                      {r.courtCentres && r.courtCentres.length > 0 && (
                        <p className="text-gray-400 text-xs mt-0.5 truncate">
                          {r.courtCentres[0]}{r.courtCentres.length > 1 ? ` +${r.courtCentres.length - 1}` : ''}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* What this affects */}
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-blue-50 border border-blue-200">
              <Icon name="InformationCircleIcon" size={18} className="text-blue-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-blue-800 text-sm font-700 mb-1">What your jurisdiction setting affects</p>
                <ul className="text-blue-700 text-xs space-y-1">
                  <li>• AI guidance — legislation, case law, and procedure specific to your jurisdiction</li>
                  <li>• Legal research — Perplexity searches your jurisdiction's courts and statutes</li>
                  <li>• Document templates — court forms and applications for your legal system</li>
                  <li>• You can change this at any time from your dashboard</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-gray-500 hover:text-gray-900 text-sm font-600 transition-colors flex items-center gap-1.5"
              >
                <Icon name="ArrowLeftIcon" size={14} />
                Back
              </button>
              <button
                type="button"
                onClick={handleJurisdictionNext}
                className="btn-gold px-8 py-3"
              >
                Continue
                <Icon name="ArrowRightIcon" size={16} className="text-white" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Tool Introduction ── */}
        {step === 3 && (
          <div className="w-full space-y-8 animate-fade-in">
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-600 text-xs font-600 mb-2">
                <Icon name="RectangleStackIcon" size={12} />
                Step 3 of 4 — Your Toolkit
              </div>
              <h1 className="font-display font-900 text-3xl sm:text-4xl text-gray-900">
                Tools built for your case
              </h1>
              <p className="text-gray-500 text-base max-w-lg mx-auto leading-relaxed">
                Based on your <span className="text-gold-600 font-700">{selectedCaseType}</span> case, here are the tools that will help you most.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recommendedTools.map((tool) => (
                <div
                  key={tool.name}
                  className={`p-5 rounded-2xl border transition-all ${
                    tool.highlight
                      ? 'border-gold-500/50 bg-gold-500/5' :'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        tool.highlight ? 'bg-gold-500 text-white' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      <Icon name={tool.icon} size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-700 text-sm text-gray-900">{tool.name}</p>
                        {tool.highlight && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-gold-500/20 text-gold-600 font-600">
                            Recommended
                          </span>
                        )}
                      </div>
                      <p className="text-gray-500 text-xs mt-1 leading-relaxed">{tool.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 p-4 rounded-2xl bg-gray-50 border border-gray-200">
              <Icon name="InformationCircleIcon" size={18} className="text-gray-400 flex-shrink-0" />
              <p className="text-gray-600 text-sm">
                All tools are available to you at any time from your dashboard. These are just the ones most relevant to your case type.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-gray-500 hover:text-gray-900 text-sm font-600 transition-colors flex items-center gap-1.5"
              >
                <Icon name="ArrowLeftIcon" size={14} />
                Back
              </button>
              <button
                type="button"
                onClick={handleToolsNext}
                className="btn-gold px-8 py-3"
              >
                Continue
                <Icon name="ArrowRightIcon" size={16} className="text-white" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: Quick Start (shown after payment) ── */}
        {step === 4 && (
          <div className="w-full space-y-8 animate-fade-in">
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-500/10 border border-green-500/20 text-green-600 text-xs font-600 mb-2">
                <Icon name="RocketLaunchIcon" size={12} />
                Step 4 of 4 — You&apos;re Ready!
              </div>
              <h1 className="font-display font-900 text-3xl sm:text-4xl text-gray-900">
                Let&apos;s get started 🚀
              </h1>
              <p className="text-gray-500 text-base max-w-lg mx-auto leading-relaxed">
                Your CourtCraft account is set up and your subscription is active. Choose where you&apos;d like to begin.
              </p>
            </div>

            {error && (
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-red-50 border border-red-200">
                <Icon name="ExclamationCircleIcon" size={16} className="text-red-500 flex-shrink-0" />
                <p className="text-red-600 text-sm">{error}</p>
              </div>
            )}

            <div className="space-y-3">
              {QUICK_START_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  disabled={saving}
                  onClick={() => handleComplete(action.href)}
                  className="w-full text-left p-5 rounded-2xl border border-gray-200 bg-white hover:border-gold-500/50 hover:bg-gray-50 transition-all duration-200 group disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gray-100 group-hover:bg-gold-500/20 flex items-center justify-center flex-shrink-0 transition-colors">
                      <Icon name={action.icon} size={22} className="text-gray-500 group-hover:text-gold-500 transition-colors" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-700 text-gray-900 text-sm">{action.label}</p>
                      <p className="text-gray-500 text-xs mt-0.5">{action.description}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs text-gold-600 font-600 hidden sm:block">{action.cta}</span>
                      {saving ? (
                        <div className="w-5 h-5 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Icon name="ArrowRightIcon" size={16} className="text-gray-400 group-hover:text-gold-500 transition-colors" />
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleComplete('/dashboard')}
                className="text-gray-500 hover:text-gray-900 text-sm transition-colors disabled:opacity-40"
              >
                Skip to dashboard →
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

import { Suspense } from 'react';

export default function OnboardingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <OnboardingContent />
    </Suspense>
  );
}
