'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';

export default function TechnicalAccessControlsPage() {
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
      <header className="border-b border-gray-800 bg-gray-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AppLogo className="h-8 w-auto" />
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400">Admin Vault</p>
            <h1 className="text-sm font-bold text-white">Technical Access Controls — Step 4</h1>
          </div>
        </div>
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-medium rounded-lg transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </button>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        {/* Classification Banner */}
        <div className="mb-8 bg-red-950 border border-red-700 rounded-2xl px-6 py-4 flex items-center gap-3">
          <svg className="w-5 h-5 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p className="text-red-300 text-sm font-bold tracking-wide">
            STRICTLY CONFIDENTIAL — OWNER USE ONLY — DO NOT DISTRIBUTE
          </p>
        </div>

        {/* Document Header */}
        <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 mb-8">
          <div className="text-center mb-6">
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400 mb-2">CourtCraft Advocate</p>
            <h2 className="text-2xl font-bold text-white mb-2">Technical Access Controls</h2>
            <p className="text-base font-semibold text-yellow-300 mb-4">Step 4 — Trade Secrets Protection Protocol</p>
            <div className="flex items-center justify-center gap-6 text-sm text-gray-400">
              <span>Date: 07 June 2026</span>
              <span>·</span>
              <span>Time to complete: 30–90 minutes</span>
              <span>·</span>
              <span>Cost: £0</span>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-5">
            <p className="text-gray-300 text-sm leading-relaxed">
              This document records the technical access controls required to protect all TS-registered trade secret assets.
              Complete each section in order. Tick each item as completed. This document serves as your evidence of
              "reasonable steps" under SI 2018/597.
            </p>
          </div>
        </div>

        <div className="space-y-8">

          {/* Section A — GitHub */}
          <ControlSection
            letter="A"
            title="GitHub Repository Controls"
            subtitle="Settings → General / Collaborators / Code security and analysis"
            urgency="Do today"
          >
            <div className="space-y-3">
              {[
                {
                  id: 'gh-1',
                  text: 'Confirm the repository is private',
                  detail: 'GitHub → Settings → General → Repository visibility → Private. If currently public, change to private immediately — this is non-negotiable before any investor meeting.',
                  critical: true,
                },
                {
                  id: 'gh-2',
                  text: 'Remove all inactive collaborators',
                  detail: 'GitHub → Settings → Collaborators and teams → Review every listed person. Remove anyone not currently active on the project. Document who was removed and when in the access log.',
                  critical: true,
                },
                {
                  id: 'gh-3',
                  text: 'Enable Secret Scanning',
                  detail: 'GitHub → Settings → Code security and analysis → Secret scanning → Enable. This automatically detects API keys, tokens, and credentials committed to the repository.',
                  critical: false,
                },
                {
                  id: 'gh-4',
                  text: 'Enable Push Protection',
                  detail: 'GitHub → Settings → Code security and analysis → Push protection → Enable. This prevents secrets from being accidentally committed in future pushes.',
                  critical: false,
                },
              ].map((item) => (
                <ChecklistItem key={item.id} text={item.text} detail={item.detail} critical={item.critical} />
              ))}
            </div>
          </ControlSection>

          {/* Section B — Master System Prompt */}
          <ControlSection
            letter="B"
            title="Master System Prompt (TS-001) — Critical"
            subtitle="The 12-segment prompt (~111,000 chars) must never exist as a readable Git file"
            urgency="Do today — non-negotiable"
            critical
          >
            <div className="bg-red-950 border border-red-800 rounded-xl p-4 mb-4">
              <p className="text-red-300 text-sm font-bold mb-2">⚠ Critical Security Check</p>
              <p className="text-red-200 text-xs leading-relaxed mb-3">
                Run the following commands in your terminal to verify the master prompt has never been committed to Git.
                If either command returns commits containing the raw prompt text, that commit history must be cleaned
                using <code className="bg-red-900 px-1 rounded">git filter-repo</code> before any investor receives repository access.
              </p>
              <div className="space-y-2">
                <CodeBlock code="git log --all --full-history -- src/lib/ai/proprietaryPrompts.ts" />
                <CodeBlock code='git log --all --full-history -S "your first 20 chars of prompt here"' />
              </div>
              <p className="text-red-300 text-xs mt-3 font-bold">
                If either returns commits with raw prompt content → clean with git filter-repo before any investor access.
                This is non-negotiable.
              </p>
            </div>
            <div className="space-y-3">
              {[
                {
                  id: 'sp-1',
                  text: 'Verify proprietaryPrompts.ts contains no raw prompt text',
                  detail: 'The file should only contain references to environment variables, not the prompt content itself. The actual prompt content must live exclusively in encrypted environment variables.',
                  critical: true,
                },
                {
                  id: 'sp-2',
                  text: 'Confirm .env.local is in .gitignore',
                  detail: 'Run: cat .gitignore | grep env — you should see .env.local listed. If not, add it immediately. Also verify .env is listed or that no real secrets are in .env.',
                  critical: true,
                },
                {
                  id: 'sp-3',
                  text: 'Verify no prompt content in Git history',
                  detail: 'Run the two git log commands above. If clean, record "Git history verified clean — [date]" in this document.',
                  critical: true,
                },
              ].map((item) => (
                <ChecklistItem key={item.id} text={item.text} detail={item.detail} critical={item.critical} />
              ))}
            </div>
          </ControlSection>

          {/* Section C — Vercel */}
          <ControlSection
            letter="C"
            title="Vercel Environment Variables"
            subtitle="Vercel Dashboard → Your Project → Settings → Environment Variables"
            urgency="Do today"
          >
            <div className="space-y-3">
              {[
                {
                  id: 'vc-1',
                  text: 'Scope system prompt variable to Production only',
                  detail: 'Vercel → Settings → Environment Variables → Find the system prompt variable → Edit → Uncheck Preview and Development → Save. The prompt must never be accessible in preview or development deployments.',
                  critical: true,
                },
                {
                  id: 'vc-2',
                  text: 'Review and remove inactive team members',
                  detail: 'Vercel → Settings → Members → Review every listed person. Remove anyone who is no longer active on the project. Document removals in the access log.',
                  critical: true,
                },
                {
                  id: 'vc-3',
                  text: 'Confirm .env.local is in .gitignore',
                  detail: 'Terminal: cat .gitignore | grep env — verify .env.local appears. This prevents local environment files from being committed.',
                  critical: false,
                },
                {
                  id: 'vc-4',
                  text: 'Audit all environment variables for sensitive content',
                  detail: 'Review every variable in Vercel Settings → Environment Variables. Ensure no raw prompt content, private keys, or credentials are stored in plaintext variable names that suggest their content.',
                  critical: false,
                },
              ].map((item) => (
                <ChecklistItem key={item.id} text={item.text} detail={item.detail} critical={item.critical} />
              ))}
            </div>
          </ControlSection>

          {/* Section D — Local Development */}
          <ControlSection
            letter="D"
            title="Local Development Discipline"
            subtitle="Pre-commit hooks and local file controls"
            urgency="Do this week"
          >
            <div className="space-y-3">
              {[
                {
                  id: 'ld-1',
                  text: 'Add .env.local to .gitignore (if not already present)',
                  detail: 'Open .gitignore in the project root. Verify .env.local is listed. If not, add it on its own line. Commit the change.',
                  critical: true,
                },
                {
                  id: 'ld-2',
                  text: 'Add any local prompt files to .gitignore',
                  detail: 'Any local file containing prompt content must be listed in .gitignore. Common patterns: *.prompt.txt, *system-prompt*, *proprietaryPrompt*. Add these patterns to .gitignore.',
                  critical: true,
                },
                {
                  id: 'ld-3',
                  text: 'Install and configure pre-commit hook (blocks files over 10,000 chars)',
                  detail: 'A pre-commit hook is already configured in this project (see .husky/pre-commit or scripts/pre-commit-check.sh). It blocks any file over 10,000 characters from being committed without confirmation — this catches accidental prompt commits. Verify it is active by running: git config core.hooksPath',
                  critical: false,
                },
              ].map((item) => (
                <ChecklistItem key={item.id} text={item.text} detail={item.detail} critical={item.critical} />
              ))}
            </div>

            {/* Pre-commit hook script */}
            <div className="mt-5 bg-gray-800 border border-gray-700 rounded-xl p-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Pre-Commit Hook Script</p>
              <p className="text-gray-300 text-xs mb-3 leading-relaxed">
                Save this as <code className="bg-gray-700 px-1 rounded">.husky/pre-commit</code> or
                <code className="bg-gray-700 px-1 rounded ml-1">.git/hooks/pre-commit</code> and make it executable
                with <code className="bg-gray-700 px-1 rounded">chmod +x</code>:
              </p>
              <CodeBlock
                code={`#!/bin/sh
# CourtCraft Advocate — Pre-commit hook
# Blocks files over 10,000 characters from being committed without confirmation
# Protects against accidental commit of the master system prompt

LIMIT=10000

for file in $(git diff --cached --name-only); do
  if [ -f "$file" ]; then
    size=$(wc -c < "$file")
    if [ "$size" -gt "$LIMIT" ]; then
      echo "" echo"⚠️  TRADE SECRET PROTECTION — PRE-COMMIT BLOCK" echo"File: $file" echo"Size: $size characters (limit: $LIMIT)" echo"" echo"This file exceeds the 10,000 character limit." echo"If this file contains the master system prompt or any TS-registered asset," echo"DO NOT commit it. Store it in environment variables only." echo"" printf"Are you sure you want to commit this file? (yes/no): "
      read answer
      if [ "$answer" != "yes" ]; then
        echo "Commit aborted."
        exit 1
      fi
    fi
  fi
done

exit 0`}
              />
            </div>
          </ControlSection>

          {/* Completion Record */}
          <div className="bg-gray-900 border border-green-800 rounded-2xl p-6">
            <p className="text-xs font-bold tracking-widest uppercase text-green-400 mb-4">Completion Record</p>
            <p className="text-gray-300 text-sm leading-relaxed mb-4">
              Record the date each section was completed. This log is your evidence of "reasonable steps" under SI 2018/597.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {['Section A — GitHub Controls', 'Section B — Master Prompt Verification', 'Section C — Vercel Controls', 'Section D — Local Development'].map((section) => (
                <div key={section} className="bg-gray-800 rounded-xl p-3">
                  <p className="text-xs font-bold text-gray-300 mb-1">{section}</p>
                  <p className="text-xs text-gray-500">Completed: _______________</p>
                  <p className="text-xs text-gray-500 mt-1">Completed by: _______________</p>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-xs text-gray-600">
            CourtCraft Advocate — Technical Access Controls · Step 4 of Trade Secrets Protection Protocol ·
            Dated 07 June 2026 · Legal basis: SI 2018/597
          </p>
        </div>
      </main>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ControlSection({
  letter,
  title,
  subtitle,
  urgency,
  critical = false,
  children,
}: {
  letter: string;
  title: string;
  subtitle: string;
  urgency: string;
  critical?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`border ${critical ? 'border-red-800' : 'border-gray-700'} bg-gray-900 rounded-2xl p-6`}>
      <div className="flex items-start gap-4 mb-5">
        <span className={`flex-shrink-0 w-9 h-9 rounded-xl ${critical ? 'bg-red-900 text-red-300' : 'bg-yellow-900 text-yellow-300'} flex items-center justify-center text-sm font-bold`}>
          {letter}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-white">{title}</h3>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${critical ? 'bg-red-900 text-red-300' : 'bg-yellow-900 text-yellow-300'}`}>
              {urgency}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function ChecklistItem({ text, detail, critical }: { text: string; detail: string; critical: boolean }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={`border ${critical ? 'border-red-900' : 'border-gray-700'} rounded-xl p-3`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-start gap-3 text-left"
      >
        <div className={`flex-shrink-0 w-5 h-5 rounded border-2 ${critical ? 'border-red-600' : 'border-gray-600'} mt-0.5`} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-200">{text}</p>
          {critical && (
            <span className="text-xs text-red-400 font-bold">Critical</span>
          )}
        </div>
        <svg
          className={`w-4 h-4 text-gray-500 flex-shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {expanded && (
        <div className="mt-3 ml-8 text-xs text-gray-400 leading-relaxed border-t border-gray-700 pt-3">
          {detail}
        </div>
      )}
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs text-green-300 font-mono overflow-x-auto whitespace-pre-wrap break-all">
      {code}
    </pre>
  );
}
