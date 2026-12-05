import { NextResponse } from 'next/server';

export async function GET() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CourtCraft — Interactive Product Demo</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --navy-900: #0f1f3d;
      --navy-700: #1a3560;
      --navy-600: #234a85;
      --navy-400: #5a7ab5;
      --gold-600: #C9A84C;
      --gold-500: #D4B866;
      --gold-400: #e0ca7a;
      --white: #ffffff;
      --gray-50: #f8f9fc;
      --gray-100: #f0f2f7;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(180deg, #f8f9fc 0%, #ffffff 60%);
      color: var(--navy-900);
      min-height: 100vh;
    }
    @keyframes fadeSlideUp {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes bounce {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-5px); }
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
    @keyframes progressBar {
      from { width: 0%; }
      to { width: 100%; }
    }
    @keyframes typing {
      from { width: 0; }
      to { width: 100%; }
    }
    .scrollbar-hide::-webkit-scrollbar { display: none; }
    .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }

    /* ── HEADER ── */
    header {
      position: sticky; top: 0; z-index: 50;
      background: rgba(255,255,255,0.94);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid rgba(26,53,96,0.10);
      padding: 14px 24px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .logo { display: flex; align-items: center; gap: 10px; text-decoration: none; }
    .logo-icon {
      width: 34px; height: 34px; border-radius: 10px;
      background: linear-gradient(135deg, #1a3560, #234a85);
      display: flex; align-items: center; justify-content: center;
      font-size: 16px; color: white;
    }
    .logo-text { font-weight: 800; font-size: 15px; color: var(--navy-900); }
    .live-badge {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 10px; border-radius: 999px;
      background: rgba(201,168,76,0.10); border: 1px solid rgba(201,168,76,0.35);
      font-size: 10px; font-weight: 700; color: #a07c2a;
    }
    .live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--gold-500); animation: pulse 2s ease infinite; }
    .cta-btn {
      padding: 9px 20px; border-radius: 10px; font-weight: 700; font-size: 12px;
      background: linear-gradient(135deg, var(--gold-600), var(--gold-500));
      color: white; border: none; cursor: pointer; text-decoration: none;
      display: inline-block;
    }

    /* ── HERO ── */
    .hero { max-width: 900px; margin: 0 auto; padding: 56px 24px 32px; text-align: center; }
    .hero-badge {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 6px 16px; border-radius: 999px; margin-bottom: 24px;
      background: rgba(201,168,76,0.10); border: 1px solid rgba(201,168,76,0.35);
      font-size: 11px; font-weight: 700; color: #a07c2a;
    }
    h1 { font-size: clamp(28px, 5vw, 48px); font-weight: 800; color: var(--navy-900); line-height: 1.15; margin-bottom: 16px; }
    .gold-text { background: linear-gradient(135deg, var(--gold-600), var(--gold-500)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .hero-sub { font-size: 16px; color: rgba(15,31,61,0.65); max-width: 560px; margin: 0 auto 32px; line-height: 1.65; }
    .stats { display: flex; flex-wrap: wrap; justify-content: center; gap: 32px; margin-bottom: 48px; }
    .stat-val { font-size: 28px; font-weight: 800; color: var(--navy-900); }
    .stat-label { font-size: 11px; color: rgba(15,31,61,0.45); font-weight: 600; }

    /* ── WALKTHROUGH ── */
    .walkthrough { max-width: 1200px; margin: 0 auto; padding: 0 24px 64px; }
    .wt-grid { display: grid; grid-template-columns: 1fr 1.5fr; gap: 32px; align-items: start; }
    @media (max-width: 900px) { .wt-grid { grid-template-columns: 1fr; } }

    /* Left steps */
    .steps-col { display: flex; flex-direction: column; gap: 10px; }
    .step-btn {
      text-align: left; border: 1.5px solid rgba(26,53,96,0.10);
      border-radius: 18px; padding: 16px 18px; cursor: pointer;
      background: white; transition: all 0.35s ease;
    }
    .step-btn.active { transform: translateX(4px); }
    .step-inner { display: flex; align-items: flex-start; gap: 14px; }
    .step-icon {
      width: 40px; height: 40px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-size: 18px; flex-shrink: 0; transition: all 0.3s ease;
      background: rgba(26,53,96,0.05); border: 1px solid rgba(26,53,96,0.10);
    }
    .step-num { font-size: 9px; font-weight: 700; color: rgba(26,53,96,0.35); letter-spacing: 0.05em; }
    .step-title { font-size: 14px; font-weight: 700; color: var(--navy-900); margin-bottom: 4px; }
    .step-sub { font-size: 11px; color: rgba(15,31,61,0.5); line-height: 1.55; }
    .step-btn.active .step-sub { color: rgba(15,31,61,0.75); }
    .progress-bar-wrap { margin-top: 10px; height: 2px; border-radius: 999px; background: rgba(26,53,96,0.08); overflow: hidden; }
    .progress-bar-fill { height: 100%; border-radius: 999px; animation: progressBar 6s linear forwards; }
    .pulse-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--gold-400); animation: pulse 2s ease infinite; margin-left: auto; flex-shrink: 0; }

    /* Right preview */
    .preview-col {}
    .browser-window {
      border-radius: 18px; overflow: hidden;
      border: 1.5px solid rgba(26,53,96,0.12);
      box-shadow: 0 24px 64px rgba(26,53,96,0.12), 0 4px 16px rgba(26,53,96,0.06);
      background: white;
    }
    .browser-chrome {
      display: flex; align-items: center; gap: 8px;
      padding: 10px 16px; border-bottom: 1px solid rgba(26,53,96,0.08);
      background: #f8f9fc;
    }
    .traffic-lights { display: flex; gap: 6px; }
    .tl { width: 12px; height: 12px; border-radius: 50%; }
    .tl-r { background: rgba(239,68,68,0.65); }
    .tl-y { background: rgba(234,179,8,0.65); }
    .tl-g { background: rgba(34,197,94,0.65); }
    .url-bar {
      flex: 1; display: flex; justify-content: center;
    }
    .url-inner {
      display: flex; align-items: center; gap: 6px;
      padding: 4px 12px; border-radius: 8px;
      background: rgba(26,53,96,0.05); border: 1px solid rgba(26,53,96,0.08);
      font-size: 10px; color: rgba(26,53,96,0.5);
    }
    .preview-content { height: 440px; overflow: hidden; position: relative; }
    .preview-panel { display: none; height: 100%; animation: fadeSlideUp 0.4s ease both; }
    .preview-panel.active { display: flex; flex-direction: column; }

    /* Step dots */
    .step-dots { display: flex; justify-content: center; gap: 8px; margin-top: 16px; }
    .dot { height: 8px; border-radius: 999px; background: rgba(26,53,96,0.15); border: none; cursor: pointer; transition: all 0.3s ease; }
    .dot.active { width: 24px; background: var(--gold-600); }
    .dot:not(.active) { width: 8px; }

    /* ── PANEL: AI CHAT ── */
    .chat-header {
      display: flex; align-items: center; gap: 12px;
      padding: 12px 16px; border-bottom: 1px solid rgba(201,168,76,0.2);
      background: rgba(201,168,76,0.06); flex-shrink: 0;
    }
    .ai-avatar {
      width: 32px; height: 32px; border-radius: 50%;
      background: rgba(201,168,76,0.15); display: flex; align-items: center; justify-content: center;
      font-size: 14px; flex-shrink: 0;
    }
    .chat-name { font-size: 12px; font-weight: 700; color: var(--navy-900); }
    .online-dot { width: 6px; height: 6px; border-radius: 50%; background: #22c55e; animation: pulse 2s ease infinite; display: inline-block; margin-right: 4px; }
    .chat-status { font-size: 10px; color: rgba(15,31,61,0.5); }
    .secure-badge {
      margin-left: auto; display: flex; align-items: center; gap: 4px;
      padding: 3px 8px; border-radius: 999px;
      background: rgba(201,168,76,0.12); border: 1px solid rgba(201,168,76,0.3);
      font-size: 8px; font-weight: 700; color: #a07c2a;
    }
    .messages { flex: 1; overflow-y: auto; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
    .msg { display: flex; align-items: flex-start; gap: 8px; }
    .msg.user { flex-direction: row-reverse; }
    .bubble {
      max-width: 82%; border-radius: 16px; padding: 10px 14px;
      font-size: 11px; line-height: 1.6; white-space: pre-line;
    }
    .bubble.ai { background: #f5f6f8; border: 1px solid rgba(26,53,96,0.10); color: var(--navy-900); border-bottom-left-radius: 4px; }
    .bubble.user { background: linear-gradient(135deg, #1a3560, #234a85); color: white; border-bottom-right-radius: 4px; }
    .msg-badge {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 2px 7px; border-radius: 999px; margin-bottom: 4px;
      background: rgba(201,168,76,0.15); border: 1px solid rgba(201,168,76,0.35);
      font-size: 8px; font-weight: 700; color: #a07c2a;
    }
    .typing-indicator { display: flex; gap: 4px; align-items: center; padding: 10px 14px; background: #f5f6f8; border: 1px solid rgba(26,53,96,0.10); border-radius: 16px; border-bottom-left-radius: 4px; width: fit-content; }
    .typing-dot { width: 6px; height: 6px; border-radius: 50%; background: rgba(26,53,96,0.4); }
    .chat-input-bar {
      padding: 10px 16px; border-top: 1px solid rgba(26,53,96,0.08); flex-shrink: 0;
    }
    .chat-input-inner {
      display: flex; align-items: center; gap: 8px;
      padding: 8px 12px; border-radius: 12px;
      background: #f5f6f8; border: 1px solid rgba(26,53,96,0.12);
    }
    .input-placeholder { font-size: 11px; color: rgba(26,53,96,0.35); flex: 1; }
    .send-btn {
      width: 26px; height: 26px; border-radius: 8px; background: var(--gold-600);
      display: flex; align-items: center; justify-content: center; font-size: 12px; color: white;
    }

    /* ── PANEL: DASHBOARD ── */
    .dash-panel { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
    .dash-header { display: flex; align-items: center; justify-content: space-between; }
    .dash-title { font-size: 12px; font-weight: 700; color: var(--navy-900); }
    .dash-sub { font-size: 10px; color: rgba(15,31,61,0.45); }
    .active-badge {
      display: flex; align-items: center; gap: 5px;
      padding: 3px 9px; border-radius: 999px;
      background: rgba(34,197,94,0.10); border: 1px solid rgba(34,197,94,0.3);
      font-size: 8px; font-weight: 700; color: #15803d;
    }
    .stats-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .stat-card {
      border-radius: 12px; padding: 8px; text-align: center;
      background: #f5f6f8; border: 1px solid rgba(26,53,96,0.10);
    }
    .stat-card-val { font-size: 16px; font-weight: 800; color: var(--navy-900); }
    .stat-card-label { font-size: 8px; color: rgba(15,31,61,0.45); font-weight: 600; margin-top: 2px; }
    .tools-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; flex: 1; }
    .tool-card {
      border-radius: 12px; padding: 10px; display: flex; flex-direction: column; gap: 4px;
      background: #fafbfc; border: 1px solid rgba(26,53,96,0.10);
      transition: all 0.3s ease; position: relative; overflow: hidden; cursor: pointer;
    }
    .tool-card.active { transform: scale(1.04); }
    .tool-card-header { display: flex; align-items: center; justify-content: space-between; }
    .tool-icon { font-size: 14px; }
    .tool-val { font-size: 9px; font-weight: 700; color: var(--navy-900); }
    .tool-name { font-size: 9px; font-weight: 700; color: var(--navy-700); line-height: 1.3; }
    .tool-stat { font-size: 8px; color: rgba(15,31,61,0.45); }
    .alert-dot { position: absolute; top: 6px; right: 6px; width: 7px; height: 7px; border-radius: 50%; background: #f97316; animation: pulse 1.5s ease infinite; }

    /* ── PANEL: DOCUMENT BUILDER ── */
    .doc-panel { display: flex; height: 100%; }
    .doc-sidebar {
      width: 130px; border-right: 1px solid rgba(26,53,96,0.08);
      padding: 12px; display: flex; flex-direction: column; gap: 4px;
      background: #f8f9fc; flex-shrink: 0;
    }
    .doc-sidebar-title { font-size: 8px; font-weight: 700; color: rgba(15,31,61,0.4); letter-spacing: 0.06em; margin-bottom: 6px; }
    .template-item {
      display: flex; align-items: center; gap: 7px;
      padding: 7px 9px; border-radius: 8px; cursor: pointer;
      transition: all 0.25s ease; border: 1px solid transparent;
    }
    .template-item.active { background: rgba(59,130,246,0.10); border-color: rgba(59,130,246,0.3); }
    .template-icon { font-size: 11px; }
    .template-name { font-size: 9px; font-weight: 600; color: rgba(15,31,61,0.55); line-height: 1.3; }
    .template-item.active .template-name { color: #1d4ed8; }
    .doc-main { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
    .doc-toolbar {
      display: flex; align-items: center; gap: 8px;
      padding: 8px 12px; border-bottom: 1px solid rgba(26,53,96,0.08);
      background: #f8f9fc; flex-shrink: 0; min-height: 36px;
    }
    .toolbar-badge {
      display: flex; align-items: center; gap: 5px;
      padding: 3px 9px; border-radius: 8px;
      font-size: 9px; font-weight: 700;
    }
    .doc-content { flex: 1; overflow-y: auto; padding: 14px; font-family: 'Courier New', monospace; font-size: 9px; color: var(--navy-900); line-height: 1.7; white-space: pre-wrap; }
    .cursor { display: inline-block; width: 2px; height: 12px; background: var(--navy-700); margin-left: 2px; animation: pulse 0.8s ease infinite; vertical-align: text-bottom; }

    /* ── PANEL: CASE ACTIVATION ── */
    .case-panel { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
    .case-header { display: flex; align-items: center; gap: 12px; }
    .case-icon {
      width: 36px; height: 36px; border-radius: 12px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center; font-size: 18px;
      background: rgba(201,168,76,0.12); border: 1px solid rgba(201,168,76,0.4);
    }
    .case-title { font-size: 12px; font-weight: 700; color: var(--navy-900); }
    .case-sub { font-size: 10px; color: rgba(15,31,61,0.45); }
    .case-count { margin-left: auto; font-size: 11px; font-weight: 700; color: rgba(15,31,61,0.45); }
    .progress-wrap { height: 6px; border-radius: 999px; background: rgba(26,53,96,0.08); overflow: hidden; }
    .progress-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #C9A84C, #D4B866); transition: width 0.7s ease; }
    .case-steps { display: flex; flex-direction: column; gap: 6px; flex: 1; }
    .case-step {
      display: flex; align-items: center; gap: 10px;
      border-radius: 12px; padding: 8px 12px; transition: all 0.5s ease;
    }
    .step-circle {
      width: 24px; height: 24px; border-radius: 50%; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center; font-size: 11px;
      transition: all 0.5s ease;
    }
    .step-field { font-size: 9px; color: rgba(15,31,61,0.5); }
    .step-value { font-size: 11px; font-weight: 600; color: var(--navy-900); }
    .insights-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .insight-card {
      display: flex; align-items: center; gap: 7px;
      border-radius: 10px; padding: 8px 10px;
      font-size: 9px; font-weight: 600; color: var(--navy-700);
      animation: fadeSlideUp 0.35s ease both;
    }
    .insight-icon { font-size: 12px; flex-shrink: 0; }

    /* ── PANEL: FILING TRACKER ── */
    .filing-panel { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
    .filing-header { display: flex; align-items: center; justify-content: space-between; }
    .filing-title { font-size: 12px; font-weight: 700; color: var(--navy-900); }
    .filing-sub { font-size: 10px; color: rgba(15,31,61,0.45); }
    .urgent-badge {
      display: flex; align-items: center; gap: 5px;
      padding: 3px 9px; border-radius: 999px;
      background: rgba(251,146,60,0.10); border: 1px solid rgba(251,146,60,0.3);
      font-size: 8px; font-weight: 700; color: #c2410c;
    }
    .filing-rows { display: flex; flex-direction: column; gap: 6px; }
    .filing-row {
      display: flex; align-items: center; gap: 10px;
      border-radius: 12px; padding: 9px 12px; transition: all 0.4s ease; cursor: pointer;
    }
    .filing-row.active { transform: translateX(3px); }
    .filing-icon-wrap {
      width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center; font-size: 13px;
    }
    .filing-name { font-size: 11px; font-weight: 700; color: var(--navy-900); }
    .filing-ref { font-size: 8px; color: rgba(15,31,61,0.35); }
    .filing-meta { font-size: 9px; color: rgba(15,31,61,0.45); }
    .filing-right { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; margin-left: auto; }
    .filing-deadline { font-size: 8px; font-weight: 700; padding: 2px 7px; border-radius: 999px; }
    .filing-status { font-size: 8px; font-weight: 700; }
    .ai-detail {
      border-radius: 12px; padding: 10px 12px; flex: 1;
      display: flex; flex-direction: column; gap: 8px;
      animation: fadeSlideUp 0.35s ease both;
    }
    .ai-detail-header { display: flex; align-items: center; gap: 6px; font-size: 10px; font-weight: 700; color: var(--navy-900); }
    .ai-detail-text { font-size: 9px; color: var(--navy-700); line-height: 1.55; }
    .ai-detail-actions { display: flex; gap: 6px; margin-top: auto; }
    .ai-action-btn {
      padding: 6px 12px; border-radius: 8px; font-size: 9px; font-weight: 700;
      border: none; cursor: pointer;
    }
    .ai-action-primary { background: linear-gradient(135deg, #1a3560, #234a85); color: white; }
    .ai-action-secondary { background: rgba(26,53,96,0.08); color: #1a3560; }

    /* ── TRUST STRIP ── */
    .trust-strip {
      max-width: 1200px; margin: 0 auto; padding: 32px 24px 0;
      border-top: 1px solid rgba(26,53,96,0.08);
      display: flex; flex-wrap: wrap; justify-content: center; gap: 24px 40px;
    }
    .trust-item { display: flex; align-items: center; gap: 8px; font-size: 12px; color: rgba(15,31,61,0.55); }
    .trust-icon { font-size: 14px; }

    /* ── BOTTOM CTA ── */
    .bottom-cta {
      max-width: 700px; margin: 48px auto 0; padding: 56px 24px;
      text-align: center; border-top: 1px solid rgba(26,53,96,0.08);
    }
    .cta-icon {
      width: 56px; height: 56px; border-radius: 18px; margin: 0 auto 24px;
      background: linear-gradient(135deg, #1a3560, #234a85);
      display: flex; align-items: center; justify-content: center; font-size: 26px;
    }
    h2 { font-size: clamp(22px, 4vw, 32px); font-weight: 800; color: var(--navy-900); margin-bottom: 14px; }
    .cta-sub { font-size: 14px; color: rgba(15,31,61,0.6); margin-bottom: 28px; line-height: 1.6; }
    .cta-buttons { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
    .cta-secondary {
      padding: 12px 28px; border-radius: 12px; font-weight: 700; font-size: 13px;
      background: rgba(26,53,96,0.06); border: 1.5px solid rgba(26,53,96,0.15); color: #1a3560;
      cursor: pointer; text-decoration: none; display: inline-block;
    }
    .cta-note { font-size: 11px; color: rgba(15,31,61,0.35); margin-top: 14px; }
  </style>
</head>
<body>

  <!-- HEADER -->
  <header>
    <div class="logo">
      <div class="logo-icon">⚖</div>
      <span class="logo-text">CourtCraft</span>
    </div>
    <div class="live-badge"><span class="live-dot"></span>LIVE DEMO</div>
    <a href="https://courtcraftadvocate.com/register" class="cta-btn">Get Started</a>
  </header>

  <!-- HERO -->
  <div class="hero">
    <div class="hero-badge">✨ Interactive Product Demo</div>
    <h1>CourtCraft in Action.<br><span class="gold-text">No Login Required.</span></h1>
    <p class="hero-sub">Explore every tool that helps self-representing litigants navigate UK family law — from AI-powered legal guidance to court-ready document generation.</p>
    <div class="stats">
      <div><div class="stat-val">5</div><div class="stat-label">Core Tools</div></div>
      <div><div class="stat-val">50+</div><div class="stat-label">Legal Templates</div></div>
      <div><div class="stat-val">24/7</div><div class="stat-label">AI Availability</div></div>
      <div><div class="stat-val">£0</div><div class="stat-label">Per AI Query</div></div>
    </div>
  </div>

  <!-- WALKTHROUGH -->
  <div class="walkthrough">
    <div class="wt-grid">

      <!-- LEFT: Step selector -->
      <div class="steps-col" id="stepsCol">
        <!-- Steps injected by JS -->
      </div>

      <!-- RIGHT: Preview window -->
      <div>
        <div class="browser-window">
          <div class="browser-chrome">
            <div class="traffic-lights">
              <div class="tl tl-r"></div>
              <div class="tl tl-y"></div>
              <div class="tl tl-g"></div>
            </div>
            <div class="url-bar">
              <div class="url-inner">🔒 courtcraftadvocate.com/dashboard</div>
            </div>
            <div id="activeLabel" style="display:flex;align-items:center;gap:5px;padding:3px 9px;border-radius:8px;font-size:9px;font-weight:700;"></div>
          </div>
          <div class="preview-content">
            <!-- Panel 0: AI Chat -->
            <div class="preview-panel active" id="panel-0">
              <div class="chat-header">
                <div class="ai-avatar">✨</div>
                <div>
                  <div class="chat-name">CourtCraft AI</div>
                  <div class="chat-status"><span class="online-dot"></span>UK Family Law Specialist · Online</div>
                </div>
                <div class="secure-badge">🔒 GDPR Secure</div>
              </div>
              <div class="messages scrollbar-hide" id="chatMessages"></div>
              <div class="chat-input-bar">
                <div class="chat-input-inner">
                  <span class="input-placeholder">Ask anything about your case…</span>
                  <div class="send-btn">➤</div>
                </div>
              </div>
            </div>

            <!-- Panel 1: Dashboard -->
            <div class="preview-panel" id="panel-1">
              <div class="dash-panel" style="height:100%">
                <div class="dash-header">
                  <div><div class="dash-title">Your Dashboard</div><div class="dash-sub">Case: Smith v Jones · Active</div></div>
                  <div class="active-badge"><span style="width:6px;height:6px;border-radius:50%;background:#22c55e;animation:pulse 2s ease infinite;display:inline-block"></span>ACTIVE</div>
                </div>
                <div class="stats-row">
                  <div class="stat-card"><div class="stat-card-val">127</div><div class="stat-card-label">Days Active</div></div>
                  <div class="stat-card"><div class="stat-card-val">12</div><div class="stat-card-label">Documents</div></div>
                  <div class="stat-card"><div class="stat-card-val">84</div><div class="stat-card-label">AI Queries</div></div>
                  <div class="stat-card"><div class="stat-card-val">7</div><div class="stat-card-label">Alerts</div></div>
                </div>
                <div class="tools-grid" id="toolsGrid"></div>
              </div>
            </div>

            <!-- Panel 2: Document Builder -->
            <div class="preview-panel" id="panel-2">
              <div class="doc-panel" style="height:100%">
                <div class="doc-sidebar">
                  <div class="doc-sidebar-title">50+ TEMPLATES</div>
                  <div class="template-item active"><span class="template-icon">📄</span><span class="template-name">C79 Enforcement</span></div>
                  <div class="template-item"><span class="template-icon">📋</span><span class="template-name">C100 Application</span></div>
                  <div class="template-item"><span class="template-icon">📝</span><span class="template-name">Position Statement</span></div>
                  <div class="template-item"><span class="template-icon">✍</span><span class="template-name">Witness Statement</span></div>
                  <div class="template-item"><span class="template-icon">📊</span><span class="template-name">Schedule of Welfare</span></div>
                  <div class="template-item"><span class="template-icon">🎓</span><span class="template-name">Skeleton Argument</span></div>
                </div>
                <div class="doc-main">
                  <div class="doc-toolbar" id="docToolbar"></div>
                  <div class="doc-content scrollbar-hide" id="docContent"></div>
                </div>
              </div>
            </div>

            <!-- Panel 3: Case Activation -->
            <div class="preview-panel" id="panel-3">
              <div class="case-panel" style="height:100%">
                <div class="case-header">
                  <div class="case-icon">⚡</div>
                  <div><div class="case-title">Activate Your Case</div><div class="case-sub">AI builds your complete legal profile</div></div>
                  <div class="case-count" id="caseCount">0/6</div>
                </div>
                <div class="progress-wrap"><div class="progress-fill" id="caseProgress" style="width:0%"></div></div>
                <div class="case-steps" id="caseSteps"></div>
                <div class="insights-grid" id="caseInsights" style="display:none"></div>
              </div>
            </div>

            <!-- Panel 4: Filing Tracker -->
            <div class="preview-panel" id="panel-4">
              <div class="filing-panel" style="height:100%">
                <div class="filing-header">
                  <div><div class="filing-title">Court Filing Tracker</div><div class="filing-sub">4 active filings · Case BS22F01234</div></div>
                  <div class="urgent-badge">⚠ 1 URGENT</div>
                </div>
                <div class="filing-rows" id="filingRows"></div>
                <div class="ai-detail" id="filingDetail" style="background:rgba(251,146,60,0.08);border:1px solid rgba(251,146,60,0.25)">
                  <div class="ai-detail-header">✨ AI Filing Assistant</div>
                  <div class="ai-detail-text" id="filingDetailText">⚠ Deadline in 5 days. I've pre-filled your bundle with supporting evidence. Ready to submit?</div>
                  <div class="ai-detail-actions">
                    <button class="ai-action-btn ai-action-primary">View Filing</button>
                    <button class="ai-action-btn ai-action-secondary">Ask AI</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Dots -->
        <div class="step-dots" id="stepDots"></div>
      </div>
    </div>

    <!-- Trust strip -->
    <div class="trust-strip">
      <div class="trust-item"><span class="trust-icon">✨</span>AI trained on UK family law</div>
      <div class="trust-item"><span class="trust-icon">🔒</span>AES-256 encrypted storage</div>
      <div class="trust-item"><span class="trust-icon">📄</span>50+ court-ready templates</div>
      <div class="trust-item"><span class="trust-icon">🕐</span>Available 24/7, no waiting</div>
      <div class="trust-item"><span class="trust-icon">💷</span>Less than 1 hour of solicitor fees</div>
    </div>
  </div>

  <!-- BOTTOM CTA -->
  <div class="bottom-cta">
    <div class="cta-icon">⚖</div>
    <h2>Ready to take control of your case?</h2>
    <p class="cta-sub">Join thousands of self-representing litigants who use CourtCraft to navigate UK family law with confidence.</p>
    <div class="cta-buttons">
      <a href="https://courtcraftadvocate.com/register" class="cta-btn" style="padding:12px 28px;font-size:13px;border-radius:12px;">Get Started</a>
      <a href="https://courtcraftadvocate.com/demo" class="cta-secondary">View Live Demo</a>
    </div>
    <p class="cta-note">Cancel anytime · GDPR compliant</p>
  </div>

<script>
  // ── DATA ──
  const STEPS = [
    { id: 0, label: 'AI Assistant', icon: '✨', num: '01', title: 'Your 24/7 Legal Expert', sub: 'Ask anything about UK family law. Get instant, case-specific guidance — like having a solicitor on call, without the £300/hr bill.', accent: { color: '#a07c2a', bg: 'rgba(201,168,76,0.10)', border: 'rgba(201,168,76,0.45)' } },
    { id: 1, label: 'Dashboard Tools', icon: '⊞', num: '02', title: '9 Powerful Tools. One Dashboard.', sub: 'Every tool you need to manage your case — from document building to contact logging — all in one place, always up to date.', accent: { color: '#1d4ed8', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.35)' } },
    { id: 2, label: 'Document Builder', icon: '📄', num: '03', title: 'Court-Ready Docs in Minutes.', sub: 'Choose from 50+ legal templates. The AI auto-fills from your case data, producing court-ready documents in under 2 minutes.', accent: { color: '#1d4ed8', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.35)' } },
    { id: 3, label: 'Case Activation', icon: '⚡', num: '04', title: 'Activate. AI Does the Rest.', sub: 'Enter your case details once. The AI builds your complete legal profile, flags urgent deadlines, and surfaces relevant precedents automatically.', accent: { color: '#059669', bg: 'rgba(52,211,153,0.08)', border: 'rgba(52,211,153,0.35)' } },
    { id: 4, label: 'Filing Tracker', icon: '📅', num: '05', title: 'Never Miss a Court Deadline.', sub: 'Track every filing, deadline, and hearing in one place. The AI monitors your case and alerts you before anything slips through the cracks.', accent: { color: '#c2410c', bg: 'rgba(251,146,60,0.08)', border: 'rgba(251,146,60,0.35)' } },
  ];

  let activeStep = 0;
  let autoPlay = true;
  let autoPlayTimer = null;

  // ── RENDER STEPS ──
  const stepsCol = document.getElementById('stepsCol');
  const stepDots = document.getElementById('stepDots');

  function renderSteps() {
    stepsCol.innerHTML = '';
    stepDots.innerHTML = '';
    STEPS.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.className = 'step-btn' + (i === activeStep ? ' active' : '');
      btn.style.cssText = i === activeStep
        ? \`background:\${s.accent.bg};border-color:\${s.accent.border};box-shadow:0 8px 32px \${s.accent.bg};transform:translateX(4px)\`
        : 'background:white;border-color:rgba(26,53,96,0.10);box-shadow:0 2px 8px rgba(26,53,96,0.04);transform:translateX(0)';
      btn.innerHTML = \`
        <div class="step-inner">
          <div class="step-icon" style="\${i===activeStep ? 'background:'+s.accent.bg+';border-color:'+s.accent.border : ''}">\${s.icon}</div>
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
              <span class="step-num" style="color:\${i===activeStep ? s.accent.color : 'rgba(26,53,96,0.35)'}">\${s.num}</span>
              <span class="step-title">\${s.label}</span>
              \${i===activeStep ? '<div class="pulse-dot"></div>' : ''}
            </div>
            <p class="step-sub">\${s.sub}</p>
          </div>
        </div>
        \${i===activeStep && autoPlay ? '<div class="progress-bar-wrap"><div class="progress-bar-fill" style="background:'+s.accent.border+'"></div></div>' : ''}
      \`;
      btn.addEventListener('click', () => { setStep(i); autoPlay = false; clearInterval(autoPlayTimer); });
      stepsCol.appendChild(btn);

      const dot = document.createElement('button');
      dot.className = 'dot' + (i === activeStep ? ' active' : '');
      dot.addEventListener('click', () => { setStep(i); autoPlay = false; clearInterval(autoPlayTimer); });
      stepDots.appendChild(dot);
    });

    // Update active label in chrome
    const s = STEPS[activeStep];
    const lbl = document.getElementById('activeLabel');
    lbl.style.cssText = \`display:flex;align-items:center;gap:5px;padding:3px 9px;border-radius:8px;font-size:9px;font-weight:700;background:\${s.accent.bg};border:1px solid \${s.accent.border};color:\${s.accent.color}\`;
    lbl.textContent = s.icon + ' ' + s.label;
  }

  function setStep(i) {
    document.getElementById('panel-' + activeStep).classList.remove('active');
    activeStep = i;
    const panel = document.getElementById('panel-' + i);
    panel.classList.add('active');
    panel.style.animation = 'none';
    panel.offsetHeight;
    panel.style.animation = 'fadeSlideUp 0.4s ease both';
    renderSteps();
    initPanel(i);
  }

  // ── AUTO PLAY ──
  function startAutoPlay() {
    autoPlayTimer = setInterval(() => {
      if (!autoPlay) return;
      setStep((activeStep + 1) % STEPS.length);
    }, 6000);
  }

  // ── PANEL INIT ──
  function initPanel(i) {
    if (i === 0) initChat();
    if (i === 1) initDashboard();
    if (i === 2) initDocBuilder();
    if (i === 3) initCaseActivation();
    if (i === 4) initFilingTracker();
  }

  // ── PANEL 0: CHAT ──
  const chatData = [
    { role: 'user', text: 'My ex is refusing contact again. What can I do?' },
    { role: 'ai', text: 'This is a breach of your court order. You have three immediate options:\\n\\n1. File a C79 enforcement application\\n2. Apply for a Prohibited Steps Order\\n3. Request an urgent hearing\\n\\nI can draft the C79 application for you right now. Shall I proceed?', badge: 'Breach Detected' },
    { role: 'user', text: 'Yes, please draft the C79 for me.' },
    { role: 'ai', text: "Drafting your C79 Enforcement Application now. I'll pre-fill it with your case details, the specific breach dates, and the relevant court order reference. This will be court-ready in under 2 minutes.", badge: 'Document Ready' },
    { role: 'user', text: 'What are my chances at the hearing?' },
    { role: 'ai', text: "Based on your case history and the 4 documented breaches, your position is strong. I've found 3 precedent cases — Re W [2012], Re L [2019], and Re C [2021] — where similar patterns led to enforcement orders.\\n\\nShall I add these to your case bundle?", badge: '3 Precedents Found' },
  ];

  function initChat() {
    const container = document.getElementById('chatMessages');
    container.innerHTML = '';
    let cancelled = false;
    const run = async () => {
      for (let i = 0; i < chatData.length; i++) {
        if (cancelled) return;
        await sleep(i === 0 ? 500 : 800);
        if (cancelled) return;
        if (chatData[i].role === 'ai') {
          const typing = makeTyping();
          container.appendChild(typing);
          container.scrollTop = container.scrollHeight;
          await sleep(900);
          if (cancelled) return;
          container.removeChild(typing);
        }
        container.appendChild(makeMsg(chatData[i]));
        container.scrollTop = container.scrollHeight;
      }
    };
    run();
    return () => { cancelled = true; };
  }

  function makeMsg(msg) {
    const wrap = document.createElement('div');
    wrap.className = 'msg ' + msg.role;
    wrap.style.animation = 'fadeSlideUp 0.35s ease both';
    if (msg.role === 'ai') {
      const avatar = document.createElement('div');
      avatar.className = 'ai-avatar';
      avatar.style.cssText = 'width:24px;height:24px;font-size:11px;flex-shrink:0;margin-top:2px';
      avatar.textContent = '✨';
      wrap.appendChild(avatar);
    }
    const col = document.createElement('div');
    col.style.cssText = 'display:flex;flex-direction:column;gap:3px;max-width:82%';
    if (msg.badge && msg.role === 'ai') {
      const badge = document.createElement('div');
      badge.className = 'msg-badge';
      badge.textContent = '✨ ' + msg.badge;
      col.appendChild(badge);
    }
    const bubble = document.createElement('div');
    bubble.className = 'bubble ' + msg.role;
    bubble.textContent = msg.text;
    col.appendChild(bubble);
    wrap.appendChild(col);
    return wrap;
  }

  function makeTyping() {
    const wrap = document.createElement('div');
    wrap.className = 'msg ai';
    wrap.style.animation = 'fadeSlideUp 0.3s ease both';
    const avatar = document.createElement('div');
    avatar.className = 'ai-avatar';
    avatar.style.cssText = 'width:24px;height:24px;font-size:11px;flex-shrink:0;margin-top:2px';
    avatar.textContent = '✨';
    wrap.appendChild(avatar);
    const ind = document.createElement('div');
    ind.className = 'typing-indicator';
    [0,1,2].forEach(i => {
      const d = document.createElement('div');
      d.className = 'typing-dot';
      d.style.animation = \`bounce 1.2s ease-in-out \${i*0.2}s infinite\`;
      ind.appendChild(d);
    });
    wrap.appendChild(ind);
    return wrap;
  }

  // ── PANEL 1: DASHBOARD ──
  const toolsData = [
    { icon: '📄', label: 'Document Builder', value: '12 docs', stat: '+3 this week', alert: false, color: '#3b82f6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)' },
    { icon: '📅', label: 'Court Filings', value: '4 upcoming', stat: 'Next: 18 Apr 2025', alert: true, color: '#f97316', bg: 'rgba(251,146,60,0.08)', border: 'rgba(251,146,60,0.25)' },
    { icon: '👥', label: 'Contact Log', value: '47 entries', stat: 'Last: Today', alert: false, color: '#22c55e', bg: 'rgba(34,197,94,0.08)', border: 'rgba(34,197,94,0.25)' },
    { icon: '💬', label: 'Comms Logger', value: '23 flagged', stat: '5 high priority', alert: true, color: '#a78bfa', bg: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.25)' },
    { icon: '💷', label: 'Finance Tracker', value: '£2,340', stat: 'Owed this month', alert: false, color: '#34d399', bg: 'rgba(52,211,153,0.08)', border: 'rgba(52,211,153,0.25)' },
    { icon: '📁', label: 'Secure Storage', value: '38 files', stat: '2.1 GB used', alert: false, color: '#22d3ee', bg: 'rgba(34,211,238,0.08)', border: 'rgba(34,211,238,0.25)' },
    { icon: '📋', label: 'Case Timeline', value: '18 events', stat: 'Updated today', alert: false, color: '#f43f5e', bg: 'rgba(244,63,94,0.08)', border: 'rgba(244,63,94,0.25)' },
    { icon: '🎓', label: 'Legal Research', value: '9 saved', stat: '3 new precedents', alert: true, color: '#6366f1', bg: 'rgba(99,102,241,0.08)', border: 'rgba(99,102,241,0.25)' },
    { icon: '🔔', label: 'Reminders', value: '6 active', stat: 'Next: Tomorrow', alert: false, color: '#f59e0b', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.25)' },
  ];

  let dashTimer = null;
  let dashActive = 0;

  function initDashboard() {
    clearInterval(dashTimer);
    dashActive = 0;
    renderTools();
    dashTimer = setInterval(() => {
      dashActive = (dashActive + 1) % toolsData.length;
      renderTools();
    }, 1300);
  }

  function renderTools() {
    const grid = document.getElementById('toolsGrid');
    if (!grid) return;
    grid.innerHTML = '';
    toolsData.forEach((t, i) => {
      const card = document.createElement('div');
      card.className = 'tool-card' + (i === dashActive ? ' active' : '');
      card.style.cssText = i === dashActive
        ? \`background:\${t.bg};border-color:\${t.border};box-shadow:0 4px 16px \${t.bg}\`
        : 'background:#fafbfc;border-color:rgba(26,53,96,0.10)';
      card.innerHTML = \`
        \${t.alert && i === dashActive ? '<div class="alert-dot"></div>' : ''}
        <div class="tool-card-header">
          <span class="tool-icon">\${t.icon}</span>
          <span class="tool-val">\${t.value}</span>
        </div>
        <div class="tool-name">\${t.label}</div>
        <div class="tool-stat">\${t.stat}</div>
      \`;
      grid.appendChild(card);
    });
  }

  // ── PANEL 2: DOCUMENT BUILDER ──
  const docText = \`IN THE FAMILY COURT
Case No: BS22F01234

APPLICATION FOR ENFORCEMENT
under Section 11J Children Act 1989

Applicant: James Smith
Respondent: Sarah Jones

The Applicant states that the Respondent has failed to comply with the Child Arrangements Order dated 14 March 2023 on the following occasions:

1. 22 October 2024 — Contact refused without notice
2. 5 November 2024 — Contact refused without notice
3. 19 November 2024 — Contact refused without notice
4. 3 December 2024 — Contact refused without notice\`;

  function initDocBuilder() {
    const toolbar = document.getElementById('docToolbar');
    const content = document.getElementById('docContent');
    if (!toolbar || !content) return;
    toolbar.innerHTML = '';
    content.textContent = '';

    let phase = 0;
    const run = async () => {
      await sleep(400);
      phase = 1;
      toolbar.innerHTML = '<div class="toolbar-badge" style="background:rgba(59,130,246,0.10);border:1px solid rgba(59,130,246,0.3);color:#1d4ed8">📄 Selecting template…</div>';
      await sleep(1200);
      phase = 2;
      toolbar.innerHTML = '<div class="toolbar-badge" style="background:rgba(201,168,76,0.10);border:1px solid rgba(201,168,76,0.3);color:#a07c2a">✨ AI filling from case data…</div>';
      await sleep(600);
      // type
      for (let i = 0; i <= docText.length; i += 4) {
        content.innerHTML = docText.slice(0, i) + '<span class="cursor"></span>';
        await sleep(16);
      }
      content.textContent = docText;
      toolbar.innerHTML = '<div class="toolbar-badge" style="background:rgba(201,168,76,0.10);border:1px solid rgba(201,168,76,0.3);color:#a07c2a">✨ AI auto-filled · Court-ready</div><div class="toolbar-badge" style="background:rgba(34,197,94,0.10);border:1px solid rgba(34,197,94,0.3);color:#15803d;margin-left:auto">✓ Ready to file</div>';
    };
    run();
  }

  // ── PANEL 3: CASE ACTIVATION ──
  const caseStepsData = [
    { label: 'Case Type', value: 'Child Arrangements Order', icon: '👥' },
    { label: 'Parties', value: 'Smith v Jones', icon: '👤' },
    { label: 'Court', value: 'Family Court, Bristol', icon: '🏛' },
    { label: 'Case Number', value: 'BS22F01234', icon: '#' },
    { label: 'Key Dates', value: 'Next hearing: 18 Apr 2025', icon: '📅' },
    { label: 'AI Profile', value: 'Building your case profile…', icon: '✨' },
  ];

  const caseInsightsData = [
    { icon: '⚠', text: '3 urgent deadlines identified', bg: 'rgba(251,146,60,0.08)', border: 'rgba(251,146,60,0.25)' },
    { icon: '📚', text: '5 relevant precedent cases found', bg: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.25)' },
    { icon: '📄', text: '4 recommended documents to file', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)' },
    { icon: '✨', text: 'AI strategy brief ready', bg: 'rgba(201,168,76,0.08)', border: 'rgba(201,168,76,0.3)' },
  ];

  function initCaseActivation() {
    const stepsEl = document.getElementById('caseSteps');
    const insightsEl = document.getElementById('caseInsights');
    const progressEl = document.getElementById('caseProgress');
    const countEl = document.getElementById('caseCount');
    if (!stepsEl) return;

    insightsEl.style.display = 'none';
    progressEl.style.width = '0%';
    countEl.textContent = '0/6';

    // render empty steps
    stepsEl.innerHTML = '';
    caseStepsData.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'case-step';
      row.id = 'cstep-' + i;
      row.style.cssText = 'background:#f5f6f8;border:1px solid rgba(26,53,96,0.10);opacity:' + (i > 0 ? '0.4' : '1');
      row.innerHTML = \`
        <div class="step-circle" id="ccirc-\${i}" style="background:rgba(26,53,96,0.06)">\${s.icon}</div>
        <div>
          <div class="step-field">\${s.label}</div>
          <div class="step-value" id="cval-\${i}">—</div>
        </div>
      \`;
      stepsEl.appendChild(row);
    });

    let step = 0;
    const advance = () => {
      if (step >= caseStepsData.length) {
        // show insights
        insightsEl.style.display = 'grid';
        insightsEl.innerHTML = '';
        caseInsightsData.forEach((ins, i) => {
          const card = document.createElement('div');
          card.className = 'insight-card';
          card.style.cssText = \`background:\${ins.bg};border:1px solid \${ins.border};animation-delay:\${i*0.1}s\`;
          card.innerHTML = \`<span class="insight-icon">\${ins.icon}</span>\${ins.text}\`;
          insightsEl.appendChild(card);
        });
        return;
      }
      const row = document.getElementById('cstep-' + step);
      const circ = document.getElementById('ccirc-' + step);
      const val = document.getElementById('cval-' + step);
      if (row) {
        const isLast = step === caseStepsData.length - 1;
        row.style.background = isLast ? 'rgba(201,168,76,0.08)' : 'rgba(34,197,94,0.06)';
        row.style.border = '1px solid ' + (isLast ? 'rgba(201,168,76,0.3)' : 'rgba(34,197,94,0.25)');
        row.style.opacity = '1';
      }
      if (circ) {
        const isLast = step === caseStepsData.length - 1;
        circ.style.background = isLast ? 'rgba(201,168,76,0.15)' : 'rgba(34,197,94,0.15)';
        circ.textContent = isLast ? '✨' : '✓';
      }
      if (val) val.textContent = caseStepsData[step].value;
      // unlock next
      if (step + 1 < caseStepsData.length) {
        const next = document.getElementById('cstep-' + (step + 1));
        if (next) next.style.opacity = '1';
      }
      step++;
      progressEl.style.width = Math.min((step / caseStepsData.length) * 100, 100) + '%';
      countEl.textContent = step + '/' + caseStepsData.length;
      setTimeout(advance, 650);
    };
    setTimeout(advance, 500);
  }

  // ── PANEL 4: FILING TRACKER ──
  const filingsData = [
    { ref: 'C79-001', title: 'Enforcement Application', status: 'Filed', date: '3 Dec 2024', urgency: 'Filed', urgBg: 'rgba(34,197,94,0.12)', urgColor: '#15803d', color: '#22c55e', bg: 'rgba(34,197,94,0.08)', border: 'rgba(34,197,94,0.25)', detail: '✓ Filed successfully. I\'ll monitor for court acknowledgement and notify you.' },
    { ref: 'C100-002', title: 'Child Arrangements', status: 'Pending', date: '18 Apr 2025', urgency: '5 days', urgBg: 'rgba(251,146,60,0.15)', urgColor: '#c2410c', color: '#f97316', bg: 'rgba(251,146,60,0.08)', border: 'rgba(251,146,60,0.25)', detail: '⚠ Deadline in 5 days. I\'ve pre-filled your bundle with supporting evidence. Ready to submit?' },
    { ref: 'FL401-003', title: 'Non-Molestation Order', status: 'Drafting', date: '25 Apr 2025', urgency: '12 days', urgBg: 'rgba(59,130,246,0.12)', urgColor: '#1d4ed8', color: '#3b82f6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)', detail: 'Draft 80% complete. 2 sections need your input before filing.' },
    { ref: 'D11-004', title: 'Variation Application', status: 'Scheduled', date: '12 May 2025', urgency: '29 days', urgBg: 'rgba(167,139,250,0.12)', urgColor: '#6d28d9', color: '#a78bfa', bg: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.25)', detail: 'Scheduled for 12 May. I\'ll send a reminder 7 days before the deadline.' },
  ];

  let filingTimer = null;
  let filingActive = 1; // start on urgent one

  function initFilingTracker() {
    clearInterval(filingTimer);
    filingActive = 1;
    renderFilings();
    filingTimer = setInterval(() => {
      filingActive = (filingActive + 1) % filingsData.length;
      renderFilings();
    }, 1800);
  }

  function renderFilings() {
    const rows = document.getElementById('filingRows');
    const detail = document.getElementById('filingDetail');
    const detailText = document.getElementById('filingDetailText');
    if (!rows) return;
    rows.innerHTML = '';
    const f = filingsData[filingActive];
    filingsData.forEach((filing, i) => {
      const row = document.createElement('div');
      row.className = 'filing-row' + (i === filingActive ? ' active' : '');
      row.style.cssText = i === filingActive
        ? \`background:\${f.bg};border:1px solid \${f.border}\`
        : 'background:#fafbfc;border:1px solid rgba(26,53,96,0.10)';
      row.innerHTML = \`
        <div class="filing-icon-wrap" style="background:\${i===filingActive ? f.bg : 'rgba(26,53,96,0.05)'};border:1px solid \${i===filingActive ? f.border : 'rgba(26,53,96,0.10)'}">📄</div>
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="filing-name">\${filing.title}</span>
            <span class="filing-ref">\${filing.ref}</span>
          </div>
          <div class="filing-meta">Bristol FC · \${filing.date}</div>
        </div>
        <div class="filing-right">
          <span class="filing-deadline" style="background:\${f.urgBg};color:\${f.urgColor}">\${f.urgency}</span>
          <span class="filing-status" style="color:\${f.color}">\${f.status}</span>
        </div>
      \`;
      rows.appendChild(row);
    });
    if (detail) {
      detail.style.cssText = \`background:\${f.bg};border:1px solid \${f.border};border-radius:12px;padding:10px 12px;flex:1;display:flex;flex-direction:column;gap:8px;animation:fadeSlideUp 0.35s ease both\`;
    }
    if (detailText) detailText.textContent = f.detail;
  }

  // ── UTILS ──
  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  // ── INIT ──
  renderSteps();
  initPanel(0);
  startAutoPlay();
</script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': 'attachment; filename="CourtCraft-Demo.html"',
      'Cache-Control': 'no-store',
    },
  });
}
