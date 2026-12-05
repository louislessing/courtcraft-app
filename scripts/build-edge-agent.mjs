#!/usr/bin/env node
/**
 * Build the courtcraft-agent Supabase Edge Function into a SINGLE self-contained
 * file that you paste into the Supabase Dashboard function editor.
 *
 *   npm run build:edge-agent
 *
 * Source of truth:
 *   - scripts/edge-agent-entry.ts   (the function logic)
 *   - src/lib/ai/*                  (prompt + gates, shared with the app)
 *
 * Output (the ONLY file in the deployed function — copy/paste this):
 *   supabase/functions/courtcraft-agent/index.ts
 *
 * Remote specifiers (`npm:`, `node:`) are left external for Supabase's Deno
 * runtime to resolve. The server-only `typeof window` guards are neutralised
 * (the edge function is server-side), and Node's `Buffer` is imported from
 * node:buffer for the one module that uses it.
 */
import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { statSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ENTRY = join(ROOT, 'scripts', 'edge-agent-entry.ts');
const OUT = join(ROOT, 'supabase', 'functions', 'courtcraft-agent', 'index.ts');

const externalRemote = {
  name: 'external-remote',
  setup(b) {
    b.onResolve({ filter: /^(npm:|node:|https:|jsr:|deno:)/ }, (args) => ({
      path: args.path,
      external: true,
    }));
  },
};

await build({
  entryPoints: [ENTRY],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'esnext',
  legalComments: 'none',
  charset: 'utf8',
  outfile: OUT,
  plugins: [externalRemote],
  // Neutralise the "server-side only" browser guards (`if (typeof window !==
  // 'undefined') throw`). Some Deno runtimes define `window`, which would make
  // the guard falsely throw. Replacing `window` with `undefined` makes the
  // condition false. These modules never use `window` for anything else.
  define: { window: 'undefined' },
  // `Buffer` is a Node global used by tier2ReviewGate; provide it from node:buffer.
  banner: {
    js:
      '// ─────────────────────────────────────────────────────────────────────\n' +
      '// AUTO-GENERATED — single-file bundle of the courtcraft-agent edge function.\n' +
      '// Paste the ENTIRE contents of this file into the Supabase Dashboard →\n' +
      '// Edge Functions → courtcraft-agent → index.ts. Do NOT edit by hand;\n' +
      '// regenerate with:  npm run build:edge-agent\n' +
      '// ─────────────────────────────────────────────────────────────────────\n' +
      'import { Buffer } from "node:buffer";',
  },
});

const kb = (statSync(OUT).size / 1024).toFixed(0);
console.log(`\n✓ Built single-file function → ${OUT} (${kb} KB)`);
console.log('  Open it, copy everything, and paste into the Supabase Dashboard editor.');
