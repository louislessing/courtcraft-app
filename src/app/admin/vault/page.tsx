'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppLogo from '@/components/ui/AppLogo';

interface VaultItem {
  id: string;
  category: string;
  categoryColor: string;
  title: string;
  subtitle: string;
  description: string;
  href: string;
  buttonLabel: string;
  bgClass: string;
  borderClass: string;
  categoryTextClass: string;
  titleTextClass: string;
  subtitleTextClass: string;
  descTextClass: string;
  buttonClass: string;
  iconPath: string;
  iconColor: string;
  iconBg: string;
  iconBorder: string;
}

const VAULT_ITEMS: VaultItem[] = [
  {
    id: 'trade-secrets',
    category: 'Legal Protection',
    categoryColor: 'text-amber-700',
    title: 'Trade Secrets Protection Register v1.0',
    subtitle: '17 assets registered · UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597) · Dated 07 June 2026',
    description: 'Must be completed before any investor meeting, due diligence data room, or commercial negotiation.',
    href: '/admin/vault/trade-secrets',
    buttonLabel: 'Open Register',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    categoryTextClass: 'text-amber-700',
    titleTextClass: 'text-amber-900',
    subtitleTextClass: 'text-amber-700',
    descTextClass: 'text-amber-600',
    buttonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
    iconPath: 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z',
    iconColor: 'text-amber-700',
    iconBg: 'bg-amber-100',
    iconBorder: 'border-amber-300',
  },
  {
    id: 'confidentiality-policy',
    category: 'Legal Protection',
    categoryColor: 'text-red-400',
    title: 'Confidential Information Policy v1.0',
    subtitle: '7 policy sections · Signed by founder · Dated 07 June 2026 · SI 2018/597 · Computer Misuse Act 1990',
    description: 'Governs access to all 17 TS-registered assets. Required before any investor meeting or NDA execution.',
    href: '/admin/vault/confidentiality-policy',
    buttonLabel: 'Open Policy',
    bgClass: 'bg-red-950',
    borderClass: 'border-red-800',
    categoryTextClass: 'text-red-400',
    titleTextClass: 'text-red-100',
    subtitleTextClass: 'text-red-300',
    descTextClass: 'text-red-400',
    buttonClass: 'bg-red-700 hover:bg-red-600 text-white',
    iconPath: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z',
    iconColor: 'text-red-300',
    iconBg: 'bg-red-900',
    iconBorder: 'border-red-700',
  },
  {
    id: 'technical-access-controls',
    category: 'Security Protocol',
    categoryColor: 'text-blue-400',
    title: 'Technical Access Controls — Step 4',
    subtitle: 'GitHub · Vercel · Pre-commit hook · .gitignore · Master prompt verification · 30–90 min · £0',
    description: 'Includes pre-commit hook script blocking files over 10,000 chars. Complete before any investor access.',
    href: '/admin/vault/technical-access-controls',
    buttonLabel: 'Open Controls',
    bgClass: 'bg-blue-950',
    borderClass: 'border-blue-800',
    categoryTextClass: 'text-blue-400',
    titleTextClass: 'text-blue-100',
    subtitleTextClass: 'text-blue-300',
    descTextClass: 'text-blue-400',
    buttonClass: 'bg-blue-700 hover:bg-blue-600 text-white',
    iconPath: 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z',
    iconColor: 'text-blue-300',
    iconBg: 'bg-blue-900',
    iconBorder: 'border-blue-700',
  },
  {
    id: 'legal-notice-headers',
    category: 'Step 5 — This Week · £0',
    categoryColor: 'text-gray-400',
    title: 'Legal Notice Headers — All TS-Registered Files',
    subtitle: 'Add trade secret notice blocks to all 6 standalone files · Constructive notice documented for 11 segment files',
    description: '',
    href: '/admin/vault/legal-notice-headers',
    buttonLabel: 'Open Step 5',
    bgClass: 'bg-gray-900',
    borderClass: 'border-gray-700',
    categoryTextClass: 'text-gray-400',
    titleTextClass: 'text-white',
    subtitleTextClass: 'text-gray-400',
    descTextClass: 'text-gray-500',
    buttonClass: 'bg-gray-700 hover:bg-gray-600 text-white',
    iconPath: 'M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5',
    iconColor: 'text-gray-300',
    iconBg: 'bg-gray-800',
    iconBorder: 'border-gray-600',
  },
  {
    id: 'nda-execution',
    category: 'Step 6 — This Week · £300–£600',
    categoryColor: 'text-purple-400',
    title: 'NDA Execution — All Access Holders',
    subtitle: '7 required NDA provisions · 6 signatory categories · 3 provider options (Kemp IT Law recommended)',
    description: 'Send NDA 48 hours before any investor meeting. Make execution a condition of the meeting proceeding.',
    href: '/admin/vault/nda-execution',
    buttonLabel: 'Open Step 6',
    bgClass: 'bg-purple-950',
    borderClass: 'border-purple-800',
    categoryTextClass: 'text-purple-400',
    titleTextClass: 'text-purple-100',
    subtitleTextClass: 'text-purple-300',
    descTextClass: 'text-purple-400',
    buttonClass: 'bg-purple-700 hover:bg-purple-600 text-white',
    iconPath: 'M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z',
    iconColor: 'text-purple-300',
    iconBg: 'bg-purple-900',
    iconBorder: 'border-purple-700',
  },
  {
    id: 'solicitor-review',
    category: 'Step 7 — 1–2 Weeks · £200–£500',
    categoryColor: 'text-indigo-400',
    title: 'Solicitor Review & Counter-Signature',
    subtitle: 'Kemp IT Law review · SI 2018/597 confirmation · Counter-signed register · Written opinion letter',
    description: 'The counter-signed register is the document that goes into your investor due diligence data room.',
    href: '/admin/vault/solicitor-review',
    buttonLabel: 'Open Step 7',
    bgClass: 'bg-indigo-950',
    borderClass: 'border-indigo-800',
    categoryTextClass: 'text-indigo-400',
    titleTextClass: 'text-indigo-100',
    subtitleTextClass: 'text-indigo-300',
    descTextClass: 'text-indigo-400',
    buttonClass: 'bg-indigo-700 hover:bg-indigo-600 text-white',
    iconPath: 'M12 3v17.25m0 0c-1.472 0-2.882.265-4.185.75M12 20.25c1.472 0 2.882.265 4.185.75M18.75 4.97A48.416 48.416 0 0012 4.5c-2.291 0-4.545.16-6.75.47m13.5 0c1.01.143 2.01.317 3 .52m-3-.52l2.62 10.726c.122.499-.106 1.028-.589 1.202a5.988 5.988 0 01-2.031.352 5.988 5.988 0 01-2.031-.352c-.483-.174-.711-.703-.59-1.202L18.75 4.971zm-16.5.52c.99-.203 1.99-.377 3-.52m0 0l2.62 10.726c.122.499-.106 1.028-.589 1.202a5.989 5.989 0 01-2.031.352 5.989 5.989 0 01-2.031-.352c-.483-.174-.711-.703-.59-1.202L5.25 4.971z',
    iconColor: 'text-indigo-300',
    iconBg: 'bg-indigo-900',
    iconBorder: 'border-indigo-700',
  },
  {
    id: 'due-diligence-data-room',
    category: 'Step 8 — Before Investor Meeting · £0',
    categoryColor: 'text-teal-400',
    title: 'Due Diligence Data Room — IP Protection Documentation',
    subtitle: '7 required documents · Interactive checklist · Folder: "IP Protection Documentation"',
    description: 'Answers "how is your IP protected?" in one click. Complete before first investor meeting.',
    href: '/admin/vault/due-diligence-data-room',
    buttonLabel: 'Open Step 8',
    bgClass: 'bg-teal-950',
    borderClass: 'border-teal-800',
    categoryTextClass: 'text-teal-400',
    titleTextClass: 'text-teal-100',
    subtitleTextClass: 'text-teal-300',
    descTextClass: 'text-teal-400',
    buttonClass: 'bg-teal-700 hover:bg-teal-600 text-white',
    iconPath: 'M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z',
    iconColor: 'text-teal-300',
    iconBg: 'bg-teal-900',
    iconBorder: 'border-teal-700',
  },
  {
    id: 'quarterly-review',
    category: 'Step 9 — Quarterly · £0',
    categoryColor: 'text-emerald-400',
    title: 'Quarterly Review Process',
    subtitle: '7 review tasks · Per-quarter checklist · Next due: 07 September 2026 · 1 hour per quarter',
    description: 'Maintains "reasonable steps" standard under SI 2018/597 over time. Required for ongoing IP protection.',
    href: '/admin/vault/quarterly-review',
    buttonLabel: 'Open Step 9',
    bgClass: 'bg-emerald-950',
    borderClass: 'border-emerald-800',
    categoryTextClass: 'text-emerald-400',
    titleTextClass: 'text-emerald-100',
    subtitleTextClass: 'text-emerald-300',
    descTextClass: 'text-emerald-400',
    buttonClass: 'bg-emerald-700 hover:bg-emerald-600 text-white',
    iconPath: 'M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99',
    iconColor: 'text-emerald-300',
    iconBg: 'bg-emerald-900',
    iconBorder: 'border-emerald-700',
  },
];

export default function VaultIndexPage() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const vaultAuth = sessionStorage.getItem('vault_authenticated');
    const adminAuth = sessionStorage.getItem('admin_authenticated');
    if (vaultAuth === 'true' || adminAuth === 'true') {
      setAuthenticated(true);
    } else {
      router.replace('/admin/login');
    }
    setChecking(false);
  }, [router]);

  if (checking) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authenticated) return null;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <AppLogo className="h-8 w-auto" />
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400">Admin</p>
            <h1 className="text-sm font-bold text-white">Owner&apos;s Vault — IP Protection</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/dashboard"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-medium rounded-lg transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Dashboard
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        {/* Page Title */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-900 border border-yellow-700 flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">Owner&apos;s Vault</h2>
              <p className="text-gray-400 text-sm">CourtCraftAdvocate Ltd. — IP Protection Documentation</p>
            </div>
          </div>
          <div className="bg-yellow-950 border border-yellow-800 rounded-xl px-5 py-3 mt-4">
            <p className="text-yellow-300 text-xs leading-relaxed">
              <strong className="text-yellow-200">Legal basis:</strong> UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597) &nbsp;·&nbsp;
              <strong className="text-yellow-200">17 assets registered</strong> &nbsp;·&nbsp;
              <strong className="text-yellow-200">Dated 07 June 2026</strong>
            </p>
          </div>
        </div>

        {/* Vault Items */}
        <div className="space-y-4">
          {VAULT_ITEMS.map((item) => (
            <div
              key={item.id}
              className={`${item.bgClass} border ${item.borderClass} rounded-2xl p-5 flex items-start gap-4`}
            >
              {/* Icon */}
              <div className={`w-10 h-10 rounded-xl ${item.iconBg} border ${item.iconBorder} flex items-center justify-center flex-shrink-0`}>
                <svg className={`w-5 h-5 ${item.iconColor}`} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d={item.iconPath} />
                </svg>
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-bold tracking-widest uppercase ${item.categoryTextClass} mb-0.5`}>
                  {item.category}
                </p>
                <h3 className={`text-sm font-bold ${item.titleTextClass}`}>{item.title}</h3>
                <p className={`text-xs ${item.subtitleTextClass} mt-1 leading-relaxed`}>{item.subtitle}</p>
                {item.description ? (
                  <p className={`text-xs ${item.descTextClass} mt-1`}>{item.description}</p>
                ) : null}
              </div>

              {/* Open Button */}
              <Link
                href={item.href}
                className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 ${item.buttonClass} text-xs font-bold rounded-xl transition-colors`}
              >
                {item.buttonLabel}
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
            </div>
          ))}
        </div>

        {/* Footer note */}
        <div className="mt-10 border-t border-gray-800 pt-6 text-center">
          <p className="text-xs text-gray-600">
            CourtCraft Advocate — Owner&apos;s Vault &nbsp;·&nbsp; Confidential &nbsp;·&nbsp; SI 2018/597 &nbsp;·&nbsp; Do not distribute
          </p>
        </div>
      </main>
    </div>
  );
}
