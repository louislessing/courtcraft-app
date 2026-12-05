'use client';

import React, { useState, useRef, useCallback } from 'react';

// ── Types ──────────────────────────────────────────────────────────────────
type Screen = 's1' | 's2' | 's3';

interface ReportData {
  title: string;
  s1: string;
  s2: string;
  s3: string;
  s4: string;
  s5: string[];
}

// ── Helpers ────────────────────────────────────────────────────────────────
function genRef(): string {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let r = 'CCA-2026-';
  for (let i = 0; i < 6; i++) r += c[Math.floor(Math.random() * c.length)];
  return r;
}

function formatDate(): string {
  const d = new Date();
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

// ── Step data ──────────────────────────────────────────────────────────────
// Seven analysis steps mirror the seven report sections. The first five are
// generated on the free tier; steps 6 & 7 are Pro-only, so they are shown (with
// their description) but marked as a Pro upgrade rather than completed.
interface Step {
  label: string;
  desc: string;
  pro?: boolean;
}

const STEPS: Step[] = [
  { label: 'Compiling your executive summary', desc: 'Pinpointing the exact statutory provisions and facts that define your case.' },
  { label: 'Modelling how a judge will see your case', desc: 'Analysing your situation from the judicial perspective and relevant case law.' },
  { label: "Anticipating the other party's arguments", desc: 'Identifying the strongest arguments the other side is likely to make.' },
  { label: 'Mapping key legal risks and vulnerabilities', desc: 'Surfacing procedural traps, timing risks and evidential weaknesses.' },
  { label: 'Assembling your evidence checklist', desc: 'Listing the evidence you must gather before court, tailored to your case.' },
  { label: 'Building your court strategy & litigation pathway', desc: 'Your step-by-step roadmap: which applications to make, in what order, and when.', pro: true },
  { label: 'Preparing court forms, documents & hearing plan', desc: 'Every court form (with form numbers), supporting documents and a hearing-by-hearing plan.', pro: true },
];

// Static descriptions for the two Pro-gated report sections.
const PRO_SECTIONS = [
  {
    label: '06 — Court strategy and litigation pathway',
    desc: 'A step-by-step litigation roadmap built around the facts you described: the applications to make, the order to make them in, realistic timelines, and the strategic decisions at each stage of your case.',
  },
  {
    label: '07 — Court forms, documents and hearing preparation',
    desc: 'Every court form you need (with form numbers), the supporting documents and statements to prepare, and a hearing-by-hearing preparation plan so you walk in fully ready.',
  },
];

// The structured-report system prompt now lives server-side in
// /api/ai/landing-analysis so the demo always returns strict JSON.

// ── Progressive (streaming) JSON parsing ────────────────────────────────────
// The report is streamed as a JSON object being written token-by-token. To show
// each section live as it is produced, we extract individual fields from the
// partial buffer without waiting for the whole object to close. Handles the
// escaped quotes inside the HTML section values (e.g. <span class=\"lr\">).
function unescapePartial(s: string): string {
  return s
    .replace(/\"/g, '"')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '')
    .replace(/\\t/g, '\t')
    .replace(/\\\//g, '/')
    .replace(/\\\\/g, '\\');
}

function extractField(buf: string, key: string): { value: string; complete: boolean } | null {
  const marker = `"${key}"`;
  const ki = buf.indexOf(marker);
  if (ki === -1) return null;
  let i = ki + marker.length;
  // Advance past whitespace and the colon to the opening quote.
  while (i < buf.length && buf[i] !== '"') {
    if (buf[i] === ':' || buf[i] === ' ' || buf[i] === '\n' || buf[i] === '\r' || buf[i] === '\t') { i++; continue; }
    return null; // not a string field (or malformed)
  }
  if (buf[i] !== '"') return null;
  i++;
  let raw = '';
  let complete = false;
  while (i < buf.length) {
    const c = buf[i];
    if (c === '\\') { raw += buf[i] + (buf[i + 1] ?? ''); i += 2; continue; }
    if (c === '"') { complete = true; break; }
    raw += c; i++;
  }
  return { value: unescapePartial(raw), complete };
}

function extractArray(buf: string, key: string): { items: string[]; complete: boolean } | null {
  const marker = `"${key}"`;
  const ki = buf.indexOf(marker);
  if (ki === -1) return null;
  let i = buf.indexOf('[', ki);
  if (i === -1) return null;
  i++;
  const items: string[] = [];
  let complete = false;
  while (i < buf.length) {
    while (i < buf.length && buf[i] !== '"' && buf[i] !== ']') i++;
    if (i >= buf.length) break;
    if (buf[i] === ']') { complete = true; break; }
    i++; // past opening quote
    let raw = '';
    let closed = false;
    while (i < buf.length) {
      const c = buf[i];
      if (c === '\\') { raw += buf[i] + (buf[i + 1] ?? ''); i += 2; continue; }
      if (c === '"') { closed = true; i++; break; }
      raw += c; i++;
    }
    if (raw) items.push(unescapePartial(raw));
    if (!closed) break; // partial trailing item
  }
  return { items, complete };
}

// Fields that make up a report, in generation order.
const REPORT_FIELDS = ['title', 's1', 's2', 's3', 's4'] as const;

interface PartialReport {
  data: Partial<ReportData>;
  done: Record<string, boolean>;
}

function parsePartialReport(raw: string): PartialReport {
  const cleaned = raw.replace(/^\s*```(?:json)?\s*/i, '');
  const data: Partial<ReportData> = {};
  const done: Record<string, boolean> = {};
  for (const key of REPORT_FIELDS) {
    const f = extractField(cleaned, key);
    if (f) { (data as any)[key] = f.value; done[key] = f.complete; }
  }
  const arr = extractArray(cleaned, 's5');
  if (arr) { data.s5 = arr.items; done.s5 = arr.complete; }
  return { data, done };
}

// Renders one HTML report section, with a live "Generating…" placeholder while
// it is still empty and a blinking cursor on the section currently streaming.
function LiveHtmlSection({
  label, html, streaming, generating,
}: { label: string; html?: string; streaming: boolean; generating: boolean }) {
  return (
    <div className="cca-report-section">
      <div className="cca-s-label">{label}</div>
      {html ? (
        <div
          className="cca-s-content"
          dangerouslySetInnerHTML={{ __html: html + (generating ? '<span class="cca-cursor"></span>' : '') }}
        />
      ) : streaming ? (
        <div className="cca-gen-placeholder"><span className="cca-gen-dot" />Generating…</div>
      ) : null}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export default function LandingPage() {
  const [screen, setScreen] = useState<Screen>('s1');
  const [question, setQuestion] = useState('');
  const [error, setError] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Analysis screen state — one entry per step (7 total; last two are Pro).
  const [stepVisible, setStepVisible] = useState<boolean[]>(() => STEPS.map(() => false));
  const [stepDone, setStepDone] = useState<boolean[]>(() => STEPS.map(() => false));
  const [currentStep, setCurrentStep] = useState(-1);

  // Report state
  const [reportRef, setReportRef] = useState('CCA-2026-XXXXXX');
  const [reportDate, setReportDate] = useState('');
  const [reportData, setReportData] = useState<ReportData | null>(null);

  // Live streaming state — the report is filled in section-by-section as the
  // model generates it (the "runtime generate & view" experience).
  const [streamingReport, setStreamingReport] = useState<Partial<ReportData> | null>(null);
  const [streamDone, setStreamDone] = useState<Record<string, boolean>>({});
  const [isStreaming, setIsStreaming] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const showScreen = useCallback((s: Screen) => {
    setScreen(s);
    window.scrollTo(0, 0);
  }, []);

  const runStepsAndFetch = useCallback(async (q: string) => {
    // Reveal the 7 analysis steps as a brief "warming up" indicator while we wait
    // for the first tokens. Steps 1–5 tick; steps 6 & 7 stay in the Pro state.
    const stepTimings = [0, 380, 760, 1140, 1520, 1900, 2200];
    const stepDuration = 420;
    stepTimings.forEach((delay, idx) => {
      setTimeout(() => {
        setStepVisible(prev => { const n = [...prev]; n[idx] = true; return n; });
        if (!STEPS[idx]?.pro) setCurrentStep(idx);
      }, delay);
      if (!STEPS[idx]?.pro) {
        setTimeout(() => {
          setStepDone(prev => { const n = [...prev]; n[idx] = true; return n; });
        }, delay + stepDuration);
      }
    });

    let fetchError: string | null = null;
    let switchedToReport = false;
    let buffer = '';
    let finalData: ReportData | null = null;

    const applyBuffer = () => {
      const { data, done } = parsePartialReport(buffer);
      setStreamingReport(data);
      setStreamDone(done);
      // As soon as we have a title, switch to the live report view so the user
      // watches it fill in (rather than waiting on the steps screen).
      if (!switchedToReport && data.title) {
        switchedToReport = true;
        setReportRef(genRef());
        setReportDate(formatDate());
        setIsStreaming(true);
        showScreen('s3');
      }
    };

    try {
      // A full report takes 18–30s+ to generate. Netlify's function timeout
      // (~10s default / ~26s max) kills the /api route mid-stream on the live
      // site → "API error 500" / network errors. So we route to the PUBLIC
      // `landing-analysis` Supabase Edge Function (150s Free / 400s Paid, with
      // streaming), derived from the SUPABASE_URL the app already uses — no extra
      // env var. If the edge function is unreachable (e.g. not deployed yet) we
      // automatically fall back to the Netlify route so the demo degrades
      // gracefully. NEXT_PUBLIC_LANDING_ANALYSIS_URL can force a specific URL.
      const NETLIFY_ROUTE = '/api/ai/landing-analysis';
      const supabaseBase = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
      const edgeUrl =
        process.env.NEXT_PUBLIC_LANDING_ANALYSIS_URL ||
        (supabaseBase ? `${supabaseBase}/functions/v1/landing-analysis` : '');

      // Ordered list of endpoints to try (edge function first, Netlify fallback).
      const attempts: { url: string; edge: boolean }[] = [];
      if (edgeUrl) attempts.push({ url: edgeUrl, edge: edgeUrl.includes('/functions/v1/') });
      if (edgeUrl !== NETLIFY_ROUTE) attempts.push({ url: NETLIFY_ROUTE, edge: false });

      let response: Response | null = null;
      let lastErr = '';
      for (const attempt of attempts) {
        try {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (attempt.edge) {
            // Public function (verify_jwt off) but the Supabase gateway still
            // expects the anon key on the apikey header to route the request.
            const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
            if (anon) {
              headers.apikey = anon;
              headers.Authorization = `Bearer ${anon}`;
            }
          }
          let r = await fetch(attempt.url, {
            method: 'POST',
            headers,
            body: JSON.stringify({ situation: q }),
          });
          if (r.ok && r.body) {
            response = r;
            break;
          }
          const errBody = await r.json().catch(() => ({}));
          lastErr = errBody.error || `API error ${r.status}`;
        } catch (e) {
          lastErr = e instanceof Error ? e.message : String(e);
        }
      }

      if (!response) {
        throw new Error(lastErr || 'Analysis service is unavailable. Please try again.');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Response stream is not readable');
      const decoder = new TextDecoder();
      let sseBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const lines = sseBuffer.split('\n');
        sseBuffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const evt = JSON.parse(line.slice(6));
            if (evt.type === 'delta' && evt.text) {
              buffer += evt.text;
              applyBuffer();
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Streaming error');
            }
          } catch (e) {
            // Only re-throw explicit stream errors; ignore malformed SSE lines.
            if (e instanceof Error && e.message && !e.message.includes('JSON')) throw e;
          }
        }
      }

      // Stream finished — parse the complete JSON strictly.
      const cleaned = buffer.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        try {
          finalData = JSON.parse(cleaned.slice(start, end + 1)) as ReportData;
        } catch {
          // Fall back to the progressively-parsed data if strict parse fails.
          const { data } = parsePartialReport(buffer);
          if (data.title && data.s1 && data.s2 && data.s3 && data.s4 && Array.isArray(data.s5)) {
            finalData = data as ReportData;
          }
        }
      }

      if (!finalData || !finalData.title || !finalData.s1 || !Array.isArray(finalData.s5)) {
        throw new Error('The analysis could not be completed. Please try again.');
      }
    } catch (err: unknown) {
      fetchError = err instanceof Error ? err.message : 'Analysis failed. Please try again.';
    }

    if (fetchError || !finalData) {
      setIsStreaming(false);
      setStreamingReport(null);
      setApiError(fetchError || 'Analysis failed. Please try again.');
      setAnalysing(false);
      showScreen('s1');
      return;
    }

    // Finalise — swap the streamed partial for the validated report.
    setReportData(finalData);
    setIsStreaming(false);
    if (!switchedToReport) {
      setReportRef(genRef());
      setReportDate(formatDate());
      showScreen('s3');
    }
  }, [showScreen]);

  const handleSubmit = useCallback(() => {
    const q = question.trim();
    if (q.length < 20) {
      setError(true);
      textareaRef.current?.focus();
      return;
    }
    setError(false);
    setApiError(null);
    setAnalysing(true);

    try { sessionStorage.setItem('cca_q', q); } catch { /* ignore */ }

    // Reset step + streaming state
    setStepVisible(STEPS.map(() => false));
    setStepDone(STEPS.map(() => false));
    setCurrentStep(-1);
    setReportData(null);
    setStreamingReport(null);
    setStreamDone({});
    setIsStreaming(false);

    showScreen('s2');

    setTimeout(() => {
      setAnalysing(false);
      runStepsAndFetch(q);
    }, 300);
  }, [question, showScreen, runStepsAndFetch]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleSubmit();
  }, [handleSubmit]);

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,700;1,9..144,400&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&display=swap');
        @keyframes cca-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.3;transform:scale(.75)}}
        @keyframes cca-spin{to{transform:rotate(360deg)}}
        .cca-root{
          --navy:#1a3560;--panel:#f8f9fb;--panel2:#f1f4f8;
          --border:rgba(26,53,96,0.10);--border2:rgba(26,53,96,0.06);
          --gold:#C9A84C;--gold2:#A8832A;
          --gold-bg:rgba(201,168,76,0.08);--gold-bd:rgba(201,168,76,0.25);
          --tx:#1a3560;--tx2:#234a85;--tx3:#3a74c8;--tx4:#94a3b8;
          --green:#10b981;--red:#ef4444;
          --serif:'Fraunces',Georgia,serif;
          --sans:'DM Sans',system-ui,sans-serif;
          background:#ffffff;
          color:var(--tx);
          font-family:var(--sans);
          font-size:14px;
          line-height:1.6;
          -webkit-font-smoothing:antialiased;
          min-height:100vh;
        }
        .cca-root *,
        .cca-root *::before,
        .cca-root *::after{box-sizing:border-box}

        /* Badge */
        .cca-badge{display:inline-flex;align-items:center;gap:8px;background:var(--gold-bg);border:1px solid var(--gold-bd);border-radius:100px;padding:5px 16px;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold2);margin-bottom:36px}
        .cca-badge-dot{width:6px;height:6px;border-radius:50%;background:var(--gold);animation:cca-pulse 2s ease-in-out infinite}

        /* Hero */
        .cca-hero-title{font-family:var(--serif);font-size:clamp(27px,4.5vw,52px);font-weight:700;text-align:center;line-height:1.15;color:var(--navy);max-width:700px;margin-bottom:18px;letter-spacing:-.3px}
        .cca-hero-title em{font-style:italic;color:var(--gold)}
        .cca-hero-sub{font-size:15px;color:#64748b;text-align:center;max-width:520px;line-height:1.75;margin-bottom:44px}
        .cca-hero-sub strong{color:var(--navy)}

        /* Question card */
        .cca-q-card{width:100%;max-width:680px;background:#ffffff;border:1.5px solid var(--border);border-radius:14px;overflow:hidden;transition:border-color .2s;box-shadow:0 2px 16px rgba(26,53,96,0.07)}
        .cca-q-card:focus-within{border-color:var(--gold-bd)}
        .cca-q-card-header{padding:10px 16px 6px;display:flex;align-items:center;gap:8px;font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:#94a3b8;border-bottom:1px solid var(--border2)}
        .cca-q-dot{width:7px;height:7px;border-radius:50%;background:var(--gold)}
        .cca-textarea{width:100%;background:transparent;border:none;outline:none;color:var(--navy);font-size:15px;font-family:var(--serif);line-height:1.8;padding:16px;resize:none;min-height:112px}
        .cca-textarea::placeholder{color:#cbd5e1;font-style:italic}
        .cca-q-card-footer{padding:9px 12px;display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--border2)}
        .cca-q-lock{font-size:11px;color:#94a3b8}
        .cca-error{font-size:12px;color:var(--red);padding:8px 16px}
        .cca-api-error{font-size:13px;color:var(--red);padding:10px 16px;background:rgba(239,68,68,0.06);border:1px solid rgba(239,68,68,0.2);border-radius:8px;margin-top:12px;max-width:680px;text-align:center}

        /* Button */
        .cca-btn{background:var(--navy);color:#ffffff;border:none;border-radius:8px;padding:10px 22px;font-size:12px;font-weight:600;letter-spacing:.8px;text-transform:uppercase;cursor:pointer;font-family:var(--sans);transition:background .15s,transform .1s;display:inline-flex;align-items:center;gap:8px;text-decoration:none}
        .cca-btn:hover{background:var(--gold);color:#ffffff}
        .cca-btn:active{transform:scale(.97)}
        .cca-btn:disabled{opacity:.5;cursor:not-allowed}

        /* Trust row */
        .cca-trust-row{display:flex;gap:24px;flex-wrap:wrap;justify-content:center;margin-top:28px}
        .cca-trust-item{font-size:11px;color:#94a3b8;display:flex;align-items:center;gap:6px}
        .cca-trust-item::before{content:'';width:4px;height:4px;border-radius:50%;background:var(--gold)}

        /* Diff strip */
        .cca-diff-strip{width:100%;max-width:680px;margin-top:52px;padding:20px 22px;border:1.5px solid var(--border);border-radius:10px;background:var(--panel)}
        .cca-diff-label{font-size:9px;text-transform:uppercase;letter-spacing:2.5px;color:var(--gold2);margin-bottom:10px;font-weight:700}
        .cca-diff-text{font-size:13px;color:#64748b;line-height:1.75}
        .cca-diff-text strong{color:var(--navy)}

        /* Analysis screen */
        .cca-analysis-brand{font-size:11px;letter-spacing:3.5px;text-transform:uppercase;color:var(--gold2);margin-bottom:52px;font-weight:700}
        .cca-step-row{display:flex;align-items:center;gap:14px;padding:13px 0;border-bottom:1px solid var(--border2);opacity:0;transform:translateY(6px);transition:opacity .35s ease,transform .35s ease;font-size:13px;color:#94a3b8}
        .cca-step-row.visible{opacity:1;transform:translateY(0)}
        .cca-step-row.done{color:var(--navy)}
        .cca-step-row.current{color:#64748b}
        .cca-step-row.current .cca-step-num{border-color:var(--gold);color:var(--gold)}
        .cca-step-num{width:22px;height:22px;border-radius:50%;border:1px solid #cbd5e1;display:flex;align-items:center;justify-content:center;font-size:10px;flex-shrink:0;color:#94a3b8;transition:all .25s}
        .cca-step-row.done .cca-step-num{background:var(--green);border-color:var(--green);color:#fff}
        .cca-analysis-caption{margin-top:44px;font-size:11px;color:#94a3b8;font-style:italic;text-align:center}
        .cca-step-text{display:flex;flex-direction:column;gap:2px;min-width:0}
        .cca-step-label{font-size:13px;line-height:1.35}
        .cca-step-desc{font-size:11px;color:#94a3b8;line-height:1.4}
        .cca-step-row.done .cca-step-desc{color:#64748b}
        .cca-step-row.pro{color:var(--gold2);opacity:1}
        .cca-step-row.pro .cca-step-num{border-color:var(--gold-bd);background:var(--gold-bg);color:var(--gold2);font-size:11px}
        .cca-step-row.pro .cca-step-label{color:var(--gold2);font-weight:600}
        .cca-step-pro-tag{margin-left:auto;flex-shrink:0;align-self:center;font-size:9px;letter-spacing:1.5px;font-weight:700;background:var(--gold-bg);border:1px solid var(--gold-bd);color:var(--gold2);border-radius:100px;padding:2px 9px}
        /* Pro-gated report sections (06 & 07) */
        .cca-s-label-pro{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
        .cca-s-pro-tag{font-size:9px;letter-spacing:1.5px;font-weight:700;background:var(--gold-bg);border:1px solid var(--gold-bd);color:var(--gold2);border-radius:100px;padding:2px 9px;-webkit-text-fill-color:var(--gold2)}
        .cca-s-pro-desc{color:#475569}
        .cca-pro-note{margin-top:12px;display:inline-flex;align-items:center;gap:8px;font-size:12px;color:var(--gold2);background:var(--gold-bg);border:1px solid var(--gold-bd);border-radius:8px;padding:9px 14px;font-family:var(--sans)}
        /* Live streaming indicators */
        @keyframes cca-blink{0%,49%{opacity:1}50%,100%{opacity:0}}
        .cca-cursor{display:inline-block;width:2px;height:1.05em;margin-left:2px;background:var(--gold);vertical-align:-2px;animation:cca-blink 1s steps(1) infinite}
        .cca-live-banner{display:flex;align-items:center;gap:10px;background:var(--gold-bg);border:1px solid var(--gold-bd);color:var(--gold2);border-radius:10px;padding:10px 16px;font-size:12px;font-weight:600;letter-spacing:.3px;margin-bottom:28px;position:sticky;top:56px;z-index:50}
        .cca-live-banner .cca-spinner{display:inline-block;color:var(--gold2);animation:cca-spin 1s linear infinite}
        .cca-gen-placeholder{display:inline-flex;align-items:center;gap:9px;font-size:13px;color:#94a3b8;font-style:italic;font-family:var(--sans);padding:4px 0}
        .cca-gen-dot{width:8px;height:8px;border-radius:50%;background:var(--gold);animation:cca-pulse 1.1s ease-in-out infinite;flex-shrink:0}

        /* Report */
        .cca-report-topbar{background:#ffffff;border-bottom:1px solid var(--border);padding:14px 28px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100;box-shadow:0 1px 8px rgba(26,53,96,0.06)}
        .cca-report-brand{font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:var(--gold2);font-weight:700}
        .cca-report-ref{font-size:11px;color:#94a3b8;font-family:'Courier New',monospace}
        .cca-report-body{max-width:720px;margin:0 auto;padding:44px 24px 72px}
        .cca-report-title-block{border-left:2px solid var(--gold);padding-left:20px;margin-bottom:40px}
        .cca-r-type{font-size:9px;text-transform:uppercase;letter-spacing:2.5px;color:var(--gold2);margin-bottom:10px;font-weight:700}
        .cca-r-title{font-family:var(--serif);font-size:20px;font-weight:700;color:var(--navy);line-height:1.4;margin:0}
        .cca-r-meta{display:flex;gap:20px;margin-top:10px;flex-wrap:wrap}
        .cca-r-meta-item{font-size:11px;color:#94a3b8}
        .cca-r-meta-item span{color:#64748b}
        .cca-report-section{margin-bottom:32px}
        .cca-s-label{font-size:9px;text-transform:uppercase;letter-spacing:2.5px;color:var(--gold2);margin-bottom:13px;font-weight:700}
        .cca-s-content{font-size:14px;line-height:1.9;color:#475569;font-family:var(--serif)}
        .lr{background:rgba(201,168,76,0.10);border:1px solid rgba(201,168,76,0.30);border-radius:3px;padding:1px 5px;font-size:11px;color:var(--gold2);font-family:var(--sans);display:inline;margin:0 2px;font-weight:600}
        .cca-action-list{list-style:none;margin-top:10px;padding:0}
        .cca-action-list li{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid var(--border2);font-size:13px;color:#475569;line-height:1.65;font-family:var(--sans)}
        .cca-action-list li::before{content:'→';color:var(--gold);flex-shrink:0;margin-top:1px}
        .cca-report-divider{border:none;border-top:1px solid var(--border2);margin:28px 0}

        /* Locked sections */
        .cca-locked-wrap{margin-bottom:28px;opacity:.25;pointer-events:none;user-select:none}
        .cca-lbar{height:11px;background:#e2e8f0;border-radius:3px;margin-bottom:7px}
        .cca-lf{width:100%}.cca-lm{width:82%}.cca-ls{width:55%}

        /* Paywall */
        .cca-paywall-block{background:var(--panel);border:1.5px solid var(--border);border-radius:13px;padding:32px 24px;text-align:center;margin-top:40px}
        .cca-paywall-icon{width:46px;height:46px;border-radius:50%;background:var(--gold-bg);border:1px solid var(--gold-bd);display:flex;align-items:center;justify-content:center;margin:0 auto 18px;font-size:20px;color:var(--gold)}
        .cca-paywall-title{font-family:var(--serif);font-size:21px;font-weight:700;color:var(--navy);margin-bottom:10px}
        .cca-paywall-sub{font-size:13px;color:#64748b;line-height:1.7;max-width:460px;margin:0 auto 22px}
        .cca-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:26px}
        .cca-chip{background:#ffffff;border:1px solid var(--border);border-radius:100px;padding:4px 13px;font-size:11px;color:#64748b}
        .cca-paywall-price{margin-top:12px;font-size:11px;color:#94a3b8}
        .cca-ai-disclaimer{text-align:center;font-size:11px;color:#94a3b8;margin:40px auto 0;padding:0 24px;line-height:1.6;max-width:600px}
        .cca-ai-disclaimer a{color:#64748b;text-decoration:underline}

        /* Spinner */
        .cca-spinner{animation:cca-spin 1s linear infinite;display:inline-block}

        /* How to structure section */
        .cca-hts-section{width:100%;max-width:680px;margin-top:52px}
        .cca-hts-heading{font-family:var(--serif);font-size:clamp(18px,3vw,24px);font-weight:700;color:var(--navy);text-align:center;margin-bottom:8px}
        .cca-hts-sub{font-size:13px;color:#64748b;text-align:center;line-height:1.65;margin-bottom:28px;max-width:520px;margin-left:auto;margin-right:auto}
        .cca-hts-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
        .cca-hts-card{background:#ffffff;border:1.5px solid var(--border);border-radius:12px;padding:18px 16px;transition:border-color .2s,box-shadow .2s;position:relative;overflow:hidden}
        .cca-hts-card:hover{border-color:var(--gold-bd);box-shadow:0 4px 16px rgba(201,168,76,0.10)}
        .cca-hts-card-wide{grid-column:1/-1}
        .cca-hts-card-icon{width:32px;height:32px;border-radius:8px;background:var(--gold-bg);border:1px solid var(--gold-bd);display:flex;align-items:center;justify-content:center;font-size:15px;margin-bottom:10px;flex-shrink:0}
        .cca-hts-card-label{font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold2);margin-bottom:5px}
        .cca-hts-card-desc{font-size:13px;color:#475569;line-height:1.6;margin-bottom:8px}
        .cca-hts-card-example{font-size:12px;color:#94a3b8;font-style:italic;line-height:1.55;padding-left:10px;border-left:2px solid var(--gold-bd)}

        /* Comparison strip */
        .cca-vs-strip{width:100%;max-width:680px;margin-top:36px;border:1.5px solid var(--border);border-radius:12px;overflow:hidden;background:#ffffff}
        .cca-vs-header{display:grid;grid-template-columns:1fr 1fr;background:var(--panel)}
        .cca-vs-col-head{padding:12px 16px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase}
        .cca-vs-col-head-cc{color:var(--gold2);border-right:1px solid var(--border)}
        .cca-vs-col-head-sol{color:#94a3b8}
        .cca-vs-row{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--border2)}
        .cca-vs-cell{padding:11px 16px;font-size:12.5px;line-height:1.5}
        .cca-vs-cell-cc{color:var(--navy);font-weight:500;border-right:1px solid var(--border2)}
        .cca-vs-cell-sol{color:#94a3b8}
        .cca-vs-footer{padding:14px 16px;background:var(--gold-bg);border-top:1px solid var(--gold-bd);text-align:center;font-size:12px;color:var(--navy);font-style:italic;font-family:var(--serif)}
        .cca-vs-footer strong{color:var(--gold2);font-style:normal}

        @media(max-width:600px){
          .cca-landing{padding:40px 16px 60px !important}
          .cca-hero-title{font-size:26px !important}
          .cca-trust-row{gap:14px}
          .cca-report-body{padding:32px 16px 60px !important}
          .cca-report-topbar{padding:12px 16px !important}
          .cca-paywall-block{padding:24px 16px !important}
          .cca-r-meta{gap:12px}
          .cca-hts-grid{grid-template-columns:1fr}
          .cca-hts-card-wide{grid-column:auto}
        }
      `}</style>

      <div className="cca-root">

        {/* ── SCREEN 1: LANDING ── */}
        {screen === 's1' && (
          <main className="cca-landing" style={{minHeight:'100vh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'60px 24px 80px'}}>
            <div className="cca-badge">
              <div className="cca-badge-dot" />
              UK Family Court AI · Specialist · Trained
            </div>

            <h1 className="cca-hero-title">
              What would you ask <em>your solicitor</em> right now?
            </h1>

            <p className="cca-hero-sub">
              CourtCraftAdvocate is a specialist AI trained exclusively on UK family court proceedings, case law, and court procedure. Type your situation. Get a comprehensive legal analysis.{' '}
              <strong>This is not ChatGPT. Not a generic AI. Entirely different.</strong>
            </p>

            <div className="cca-q-card">
              <div className="cca-q-card-header">
                <div className="cca-q-dot" />
                Describe your legal situation
              </div>
              <textarea
                ref={textareaRef}
                className="cca-textarea"
                placeholder="e.g. My ex-partner has stopped all contact with my children for six weeks without a court order. I have been the primary carer since birth. What are my legal options and what should I do first..."
                rows={5}
                value={question}
                onChange={e => { setQuestion(e.target.value); if (error && e.target.value.trim().length >= 20) setError(false); }}
                onKeyDown={handleKeyDown}
                aria-label="Describe your legal situation"
              />
              {error && (
                <div className="cca-error" role="alert">
                  Please describe your situation in more detail so we can generate an accurate analysis.
                </div>
              )}
              <div className="cca-q-card-footer">
                <span className="cca-q-lock">🔒 Encrypted · Confidential · Not shared</span>
                <button
                  className="cca-btn"
                  onClick={handleSubmit}
                  disabled={analysing}
                  aria-label="Analyse my case"
                >
                  {analysing ? (
                    <><span className="cca-spinner">⟳</span> Analysing...</>
                  ) : (
                    <>Analyse My Case →</>
                  )}
                </button>
              </div>
            </div>

            {apiError && (
              <div className="cca-api-error" role="alert">
                {apiError} — Please try again.
              </div>
            )}

            {/* ── How to Structure Your Question ── */}
            <section className="cca-hts-section" aria-labelledby="hts-heading">
              <h2 className="cca-hts-heading" id="hts-heading">How to structure your question</h2>
              <p className="cca-hts-sub">
                The more detail you give, the more precise your analysis. Unlike a generic AI, CourtCraft uses every piece of context to generate court-specific, situation-specific output.
              </p>

              <div className="cca-hts-grid">
                <div className="cca-hts-card">
                  <div className="cca-hts-card-icon">👤</div>
                  <div className="cca-hts-card-label">Make it personal</div>
                  <p className="cca-hts-card-desc">State your role, your relationship to the other party, and who the children are.</p>
                  <p className="cca-hts-card-example">"I am the mother, primary carer since birth. The father has parental responsibility but has not lived with us for two years..."</p>
                </div>

                <div className="cca-hts-card">
                  <div className="cca-hts-card-icon">📋</div>
                  <div className="cca-hts-card-label">Describe your situation</div>
                  <p className="cca-hts-card-desc">What has happened, when it started, and what the other party has done or said.</p>
                  <p className="cca-hts-card-example">"Contact was stopped on 14 March with no explanation. I have sent three messages that were ignored and one solicitor's letter..."</p>
                </div>

                <div className="cca-hts-card">
                  <div className="cca-hts-card-icon">📄</div>
                  <div className="cca-hts-card-label">Include document extracts</div>
                  <p className="cca-hts-card-desc">Paste relevant sections from court orders, CAFCASS reports, or solicitor letters directly into your question.</p>
                  <p className="cca-hts-card-example">"The existing order at paragraph 4 states that contact shall take place every Saturday 10am–6pm..."</p>
                </div>

                <div className="cca-hts-card">
                  <div className="cca-hts-card-icon">⚖️</div>
                  <div className="cca-hts-card-label">Give hearing details</div>
                  <p className="cca-hts-card-desc">If a hearing is coming, state the type, date, court, and what is being decided.</p>
                  <p className="cca-hts-card-example">"I have a FHDRA listed for 3 September at Manchester Family Court. The CAFCASS safeguarding letter has not yet been received..."</p>
                </div>

                <div className="cca-hts-card cca-hts-card-wide">
                  <div className="cca-hts-card-icon">🎯</div>
                  <div className="cca-hts-card-label">State what you need</div>
                  <p className="cca-hts-card-desc">Tell the AI exactly what output you want — a strategy, a position statement, specific court forms, or an explanation of your legal rights. The more specific your ask, the more actionable your report.</p>
                  <p className="cca-hts-card-example">"I need to know what to say at the hearing, whether I should apply for a prohibited steps order before it, and which court forms I need to file this week..."</p>
                </div>
              </div>

              <div className="cca-vs-strip" role="table" aria-label="CourtCraft vs Solicitor comparison">
                <div className="cca-vs-header" role="row">
                  <div className="cca-vs-col-head cca-vs-col-head-cc" role="columnheader">CourtCraft</div>
                  <div className="cca-vs-col-head cca-vs-col-head-sol" role="columnheader">Solicitor</div>
                </div>
                {[
                  ['Instant analysis, available 24/7', '3–5 day wait for an appointment'],
                  ['£45/month, unlimited analyses', '£250–£400 per hour, per question'],
                  ['Trained exclusively on UK family court', 'General legal knowledge across all areas'],
                  ['Full privacy — no office visit required', 'In-person or video appointment required'],
                  ['Court forms and documents identified', 'Separate fees for document preparation'],
                ].map(([cc, sol], i) => (
                  <div className="cca-vs-row" key={i} role="row">
                    <div className="cca-vs-cell cca-vs-cell-cc" role="cell">✓ {cc}</div>
                    <div className="cca-vs-cell cca-vs-cell-sol" role="cell">{sol}</div>
                  </div>
                ))}
                <div className="cca-vs-footer">
                  The same legal knowledge. <strong>A fraction of the cost.</strong> Available the moment you need it.
                </div>
              </div>
            </section>

            <nav className="cca-trust-row" aria-label="Trust indicators">
              <div className="cca-trust-item">McKenzie Friend certified</div>
              <div className="cca-trust-item">Children Act 1989</div>
              <div className="cca-trust-item">Family Procedure Rules 2010</div>
              <div className="cca-trust-item">England &amp; Wales only</div>
            </nav>

            <div className="cca-diff-strip">
              <div className="cca-diff-label">Not a generic AI assistant</div>
              <p className="cca-diff-text">
                CourtCraftAdvocate is <strong>trained exclusively on UK family court proceedings</strong>, statutory instruments, practice directions, and decades of case law. It knows your court forms, your CAFCASS process, your hearing sequence. It does not give a general internet answer — it generates a{' '}
                <strong>court-ready legal analysis built around your specific situation</strong>.
              </p>
            </div>
          </main>
        )}

        {/* ── SCREEN 2: ANALYSIS ── */}
        {screen === 's2' && (
          <div style={{minHeight:'100vh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'60px 24px'}}>
            <div className="cca-analysis-brand">CourtCraft Advocate™</div>
            <div style={{width:'100%',maxWidth:'460px'}}>
              {STEPS.map((step, idx) => (
                <div
                  key={idx}
                  className={[
                    'cca-step-row',
                    stepVisible[idx] ? 'visible' : '',
                    stepDone[idx] ? 'done' : '',
                    step.pro ? 'pro' : '',
                    currentStep === idx && !stepDone[idx] && !step.pro ? 'current' : '',
                  ].filter(Boolean).join(' ')}
                  aria-live={currentStep === idx ? 'polite' : undefined}
                >
                  <div className="cca-step-num">
                    {step.pro ? '🔒' : stepDone[idx] ? '✓' : idx + 1}
                  </div>
                  <div className="cca-step-text">
                    <span className="cca-step-label">{step.label}</span>
                    <span className="cca-step-desc">{step.desc}</span>
                  </div>
                  {step.pro && <span className="cca-step-pro-tag">PRO</span>}
                </div>
              ))}
            </div>
            <p className="cca-analysis-caption">
              Trained exclusively on UK family court proceedings — not a general AI assistant.
            </p>
          </div>
        )}

        {/* ── SCREEN 3: REPORT + PAYWALL (renders live while streaming) ── */}
        {screen === 's3' && (reportData || streamingReport) && (() => {
          const view = (reportData || streamingReport) as Partial<ReportData>;
          const isFinal = !!reportData;
          const s5 = view.s5 || [];
          const gen = (k: string) => isStreaming && !!(view as any)[k] && !streamDone[k];
          return (
          <>
            <header className="cca-report-topbar">
              <div className="cca-report-brand">CourtCraft Advocate™</div>
              <div className="cca-report-ref">{reportRef}</div>
            </header>

            <main className="cca-report-body">
              {isStreaming && (
                <div className="cca-live-banner" aria-live="polite">
                  <span className="cca-spinner">⟳</span>
                  Generating your analysis in real time…
                </div>
              )}

              <div className="cca-report-title-block">
                <div className="cca-r-type">Legal Analysis Report · UK Family Court</div>
                <h2 className="cca-r-title">
                  {view.title || 'Preparing your analysis…'}
                  {isStreaming && !streamDone.title && view.title && <span className="cca-cursor" />}
                </h2>
                <div className="cca-r-meta">
                  <div className="cca-r-meta-item">Generated: <span>{reportDate}</span></div>
                  <div className="cca-r-meta-item">Jurisdiction: <span>England &amp; Wales</span></div>
                  <div className="cca-r-meta-item">Classification: <span>Confidential</span></div>
                </div>
              </div>

              <LiveHtmlSection label="01 — Executive summary" html={view.s1} streaming={isStreaming} generating={gen('s1')} />
              <hr className="cca-report-divider" />
              <LiveHtmlSection label="02 — How a judge will see this case" html={view.s2} streaming={isStreaming} generating={gen('s2')} />
              <hr className="cca-report-divider" />
              <LiveHtmlSection label="03 — What the other party will argue" html={view.s3} streaming={isStreaming} generating={gen('s3')} />
              <hr className="cca-report-divider" />
              <LiveHtmlSection label="04 — Key legal risks and vulnerabilities" html={view.s4} streaming={isStreaming} generating={gen('s4')} />
              <hr className="cca-report-divider" />

              {/* Section 05 */}
              <div className="cca-report-section">
                <div className="cca-s-label">05 — Evidence you must have before court</div>
                {s5.length > 0 ? (
                  <ul className="cca-action-list">
                    {s5.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                ) : isStreaming ? (
                  <div className="cca-gen-placeholder"><span className="cca-gen-dot" />Generating…</div>
                ) : null}
              </div>
              <hr className="cca-report-divider" />

              {/* Pro-gated sections 06–07 + paywall — shown once the free analysis
                  has finished streaming, so the layout doesn't jump mid-generation. */}
              {isFinal ? (
                <>
                  {PRO_SECTIONS.map((sec, idx) => (
                    <React.Fragment key={sec.label}>
                      <div className="cca-report-section">
                        <div className="cca-s-label cca-s-label-pro">
                          {sec.label}
                          <span className="cca-s-pro-tag">PRO</span>
                        </div>
                        <p className="cca-s-content cca-s-pro-desc">{sec.desc}</p>
                        <div className="cca-pro-note">
                          🔒 The full section {idx === 0 ? '06' : '07'} analysis is generated for your case with CourtCraft Pro.
                        </div>
                      </div>
                      <hr className="cca-report-divider" />
                    </React.Fragment>
                  ))}
                </>
              ) : (
                <div className="cca-report-section">
                  <div className="cca-gen-placeholder"><span className="cca-gen-dot" />Preparing sections 06 &amp; 07 (Pro)…</div>
                </div>
              )}

              {/* Paywall — only after streaming completes */}
              {isFinal && (
              <div className="cca-paywall-block">
                <div className="cca-paywall-icon" aria-hidden="true">🔒</div>
                <h3 className="cca-paywall-title">Your full case analysis is ready.</h3>
                <p className="cca-paywall-sub">
                  Sections 06 and 07 contain your complete court strategy, litigation pathway, all required court forms and documents, and full hearing preparation — generated specifically for your situation.
                </p>
                <div className="cca-chips">
                  <span className="cca-chip">Full 7-section legal report</span>
                  <span className="cca-chip">50+ court-ready document templates</span>
                  <span className="cca-chip">AI legal assistant, 24/7</span>
                  <span className="cca-chip">Real McKenzie Friend support</span>
                  <span className="cca-chip">Unlimited case analyses</span>
                </div>
                <a href="/register" className="cca-btn">
                  Access My Full Report →
                </a>
                <p className="cca-paywall-price">£45/month &nbsp;·&nbsp; Full platform access &nbsp;·&nbsp; No hidden fees</p>
              </div>
              )}

              <p className="cca-ai-disclaimer">
                This analysis is AI-generated guidance and does not constitute legal advice. Verify all information with official court guidance at{' '}
                <a href="https://www.judiciary.gov.uk" target="_blank" rel="noopener noreferrer">
                  judiciary.gov.uk
                </a>{' '}
                before relying on it in court proceedings.
              </p>
            </main>
          </>
          );
        })()}
      </div>
    </>
  );
}
