#!/usr/bin/env node
/**
 * Build the admin "Super Agent" into a SINGLE self-contained Supabase Edge
 * Function file that you paste into the Supabase Dashboard function editor.
 *
 *   npm run build:super-agent
 *
 * WHY: The Super Agent runs a multi-round tool-calling loop plus long report
 * generation that regularly exceeds Netlify's ~30s synchronous-function cap
 * (the connection is killed mid-stream → `net::ERR_HTTP2_PROTOCOL_ERROR` in the
 * browser). Supabase Edge Functions allow 150s (Free) / 400s (Paid) of wall
 * clock WITH live streaming, so the long generation runs here instead.
 *
 * SOURCE OF TRUTH: src/app/api/admin/ai-agent/route.ts
 * That Next.js route is already self-contained (only imports @supabase/supabase-js,
 * fs, path, next/server) and uses web-standard Response/ReadableStream + fetch
 * for every provider — so it ports to Deno with a handful of mechanical swaps
 * applied here at build time:
 *
 *   - `@supabase/supabase-js`  → `npm:@supabase/supabase-js@2`
 *   - Node `fs` / `path`       → `node:fs` / `node:path` (Deno-native)
 *   - `process.env.X`/`cwd()`  → a Deno shim reading `Deno.env` (with
 *                                 NEXT_PUBLIC_SUPABASE_URL → SUPABASE_URL fallback)
 *   - cookie admin auth        → admin login sets a JS-readable, Super-Agent-
 *                                 scoped `sa_token` cookie (HS256 JWT); the admin
 *                                 UI forwards it as a Bearer token, verified here
 *                                 with ADMIN_SESSION_SECRET (no app-domain endpoint)
 *   - `export function POST()` → `Deno.serve()` wrapper with CORS
 *
 * The filesystem code-intelligence tools (read/write/patch project files) cannot
 * work on Supabase (there is no repo on the function host) — and they already do
 * not work on Netlify production (ephemeral, read-only FS). They are left in but
 * simply return "file not found"/fail gracefully in this runtime.
 *
 * OUTPUT (the ONLY deployed file — copy/paste this):
 *   supabase/functions/super-agent/index.ts
 */
import { transform } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src', 'app', 'api', 'admin', 'ai-agent', 'route.ts');
const OUT_DIR = join(ROOT, 'supabase', 'functions', 'super-agent');
const OUT = join(OUT_DIR, 'index.ts');

let src = readFileSync(SRC, 'utf8');

// Fail loudly if a marker we depend on has changed, so we never silently ship a
// broken bundle after route.ts is refactored.
function replaceOnce(haystack, find, replaceWith, label) {
  const idx = haystack.indexOf(find);
  if (idx === -1) {
    throw new Error(
      `build-super-agent: could not find expected snippet for "${label}". ` +
        `route.ts changed — update scripts/build-super-agent.mjs to match.`,
    );
  }
  if (haystack.indexOf(find, idx + find.length) !== -1) {
    throw new Error(`build-super-agent: snippet for "${label}" is not unique — tighten the match.`);
  }
  return haystack.slice(0, idx) + replaceWith + haystack.slice(idx + find.length);
}

// 1) Strip the Node/Next imports + Vercel-only runtime config (provided by preamble).
src = replaceOnce(src, `import { createClient } from '@supabase/supabase-js';\n`, '', 'supabase import');
src = replaceOnce(src, `import * as fs from 'fs';\n`, '', 'fs import');
src = replaceOnce(src, `import { NextRequest } from 'next/server';\n`, '', 'next import');
src = replaceOnce(src, `import * as path from 'path';\n`, '', 'path import');
// Inline the shared Claude fallback helper (single-file Supabase bundle). The
// helper is pure TS with no imports; its `export` keywords are removed so the
// functions become plain module-level declarations. Types are stripped by the
// final esbuild transform.
src = replaceOnce(src, `import { anthropicFetch } from '@/lib/ai/claudeFallback';\n`, '', 'claudeFallback import');
const FALLBACK_SRC = readFileSync(join(ROOT, 'src', 'lib', 'ai', 'claudeFallback.ts'), 'utf8').replace(/^export /gm, '');
src = replaceOnce(src, `export const maxDuration = 300;\n`, '', 'maxDuration');
src = replaceOnce(src, `export const dynamic = 'force-dynamic';\n`, '', 'dynamic');

// 2) Remove the cookie-based auth helper (replaced by token auth in preamble).
src = replaceOnce(
  src,
  `function isAdminAuthenticated(request: NextRequest): boolean {\n  const cookie = request.cookies.get('admin_authenticated')?.value;\n  return cookie === 'true';\n}\n`,
  '',
  'isAdminAuthenticated',
);

// 3) Convert the POST handler into a plain function + swap the auth check.
src = replaceOnce(
  src,
  `export async function POST(request: NextRequest) {\n  if (!isAdminAuthenticated(request)) {\n    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } });\n  }`,
  `async function handleSuperAgent(request: Request): Promise<Response> {\n  {\n    const authErr = await verifyAdminToken(request);\n    if (authErr) return authErr;\n  }`,
  'POST handler',
);

const PREAMBLE = `// ─────────────────────────────────────────────────────────────────────────────
// AUTO-GENERATED — single-file bundle of the admin "super-agent" edge function.
// Paste the ENTIRE contents of this file into the Supabase Dashboard →
// Edge Functions → super-agent → index.ts. Do NOT edit by hand; regenerate with:
//   npm run build:super-agent
// Source of truth: src/app/api/admin/ai-agent/route.ts
// ─────────────────────────────────────────────────────────────────────────────
import { createClient } from "npm:@supabase/supabase-js@2";
import { Buffer } from "node:buffer";
import * as fs from "node:fs";
import * as path from "node:path";

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
};

// ── process shim: route.ts reads process.env.* and process.cwd() ──────────────
// Supabase auto-injects SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY.
// The app code reads the NEXT_PUBLIC_ names, so fall back to the injected ones.
const ENV_FALLBACKS: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: "SUPABASE_URL",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "SUPABASE_ANON_KEY",
};
const process: any = {
  cwd: () => "/tmp",
  env: new Proxy(
    {},
    {
      get: (_t, k) => {
        const key = String(k);
        return Deno.env.get(key) ?? (ENV_FALLBACKS[key] ? Deno.env.get(ENV_FALLBACKS[key]) : undefined);
      },
    },
  ),
};

// ── Admin auth: verify the short-lived HS256 token minted by the Netlify bridge
//    /api/admin/super-agent-token (signed with ADMIN_SESSION_SECRET). This edge
//    function MUST be deployed with "Verify JWT" OFF (verify_jwt = false) so the
//    Supabase gateway lets our custom token through to this check. ────────────
function b64urlToBytes(s: string): Uint8Array {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function verifyAdminToken(request: Request): Promise<Response | null> {
  const deny = () =>
    new Response(JSON.stringify({ error: "Unauthorized — a valid admin session is required." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  const secret = Deno.env.get("ADMIN_SESSION_SECRET") || "admin-session-courtcraft-2024";
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "").trim();
  if (!token) return deny();
  const parts = token.split(".");
  if (parts.length !== 3) return deny();
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      b64urlToBytes(parts[2]),
      new TextEncoder().encode(parts[0] + "." + parts[1]),
    );
    if (!ok) return deny();
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
    if (payload.scope !== "super-agent") return deny();
    if (typeof payload.exp === "number" && Math.floor(Date.now() / 1000) > payload.exp) return deny();
    return null;
  } catch {
    return deny();
  }
}

`;

const WRAPPER = `

// ─── Deno.serve wrapper (CORS + method guard) ────────────────────────────────
const superAgentCors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: superAgentCors });
  }
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...superAgentCors, "Content-Type": "application/json" },
    });
  }
  const resp = await handleSuperAgent(request);
  const headers = new Headers(resp.headers);
  for (const [k, v] of Object.entries(superAgentCors)) headers.set(k, v);
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
});
`;

const combined = PREAMBLE + FALLBACK_SRC + '\n' + src + WRAPPER;

// Transpile TS → JS (strip types/interfaces) while leaving npm:/node: imports
// intact for Supabase's Deno runtime to resolve. Also validates syntax.
const { code } = await transform(combined, {
  loader: 'ts',
  format: 'esm',
  target: 'esnext',
  legalComments: 'none',
  charset: 'utf8',
});

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT, code, 'utf8');

const kb = (statSync(OUT).size / 1024).toFixed(0);
console.log(`\n✓ Built single-file function → ${OUT} (${kb} KB)`);
console.log('  Open it, copy everything, and paste into the Supabase Dashboard editor.');
console.log('  Remember: set "Verify JWT" OFF for this function, and add the secrets');
console.log('  (ANTHROPIC_API_KEY, ADMIN_SESSION_SECRET, + any tool keys you use).');
