# courtcraft-agent — Supabase Edge Function

Runs the CourtCraft AI chat generation on Supabase (Deno) instead of the Netlify
Next.js route, so long court-report generations aren't cut off by Netlify's
10–60s function/stream cap. Supabase Edge Functions allow **150s (Free)** /
**400s (Paid)** of wall-clock **with live streaming**.

It is a faithful port of `src/app/api/ai/courtcraft-agent/route.ts`. Same
request/response contract, so the existing frontend SSE parser works unchanged.

## How the code is organised

- **`index.ts`** — the ONE deployed file: a self-contained, single-file bundle
  you paste into the Supabase Dashboard. Everything is inlined; only `npm:` /
  `node:` imports are left for Deno to resolve. **Generated — do not edit.**
- The build source lives outside this folder:
  - `scripts/edge-agent-entry.ts` — the function logic.
  - `src/lib/ai/*` — the prompt + gates (shared with the app; single source of
    truth). Editing the prompt there and rebuilding keeps the two in sync.

## ▶ Deploy via the Supabase Dashboard (GUI — no CLI needed)

**Step 1 — build the single paste-ready file:**

```bash
npm run build:edge-agent
```

This bundles `scripts/edge-agent-entry.ts` + `src/lib/ai/*` into the single
`supabase/functions/courtcraft-agent/index.ts` (~276 KB).

**Step 2 — create the function in the dashboard:**
1. Supabase Dashboard → your project → **Edge Functions** → **Create a function**.
2. Name it exactly **`courtcraft-agent`**.
3. Open `supabase/functions/courtcraft-agent/index.ts`, select **all**, copy,
   and paste it over the entire contents of the editor's `index.ts`.
4. Leave **"Verify JWT with legacy secret" / Enforce JWT ON** (the default) — the
   function also checks the token's `role === 'authenticated'` so the public
   anon key can't call it.
5. Click **Deploy**.

**Step 3 — add the secret (Dashboard → Edge Functions → Secrets, or Project
Settings → Edge Functions → Secrets):**

| Name | Value |
|------|-------|
| `ANTHROPIC_API_KEY` | your Anthropic key (`sk-ant-...`) — same one the app uses |

That's the only secret you must add. `SUPABASE_URL` and `SUPABASE_ANON_KEY` are
provided automatically by Supabase — do **not** add them.

**Whenever you change the prompt** (`src/lib/ai/proprietaryPrompts.ts` etc.):
re-run `npm run build:edge-agent`, then re-paste `index.ts` into the dashboard
editor and Deploy again.

## Turn it on in the app

**No new Netlify variable is required.** The frontend derives the function URL
from the `NEXT_PUBLIC_SUPABASE_URL` it already uses:
`<SUPABASE_URL>/functions/v1/courtcraft-agent`. So once this function is deployed
and you redeploy the frontend, the app calls it automatically (with the
signed-in user's token).

Ordering matters: **deploy + smoke-test the Supabase function first**, then
redeploy the frontend.

**Rollback:** set a single Netlify env var to force the old Netlify route, then
redeploy the frontend:

```
NEXT_PUBLIC_AI_AGENT_URL=/api/ai/courtcraft-agent
```

(You can also point `NEXT_PUBLIC_AI_AGENT_URL` at a fully custom function URL if
you ever need to.)

## Smoke test (before flipping the flag)

```bash
# Grab a logged-in user's access token from the browser devtools:
#   Application → Local Storage → sb_...auth-token  (the access_token field)
TOKEN="<user access_token>"
REF="<YOUR_PROJECT_REF>"

curl -N -X POST "https://$REF.supabase.co/functions/v1/courtcraft-agent" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"What is a MIAM? One sentence."}]}'
```

Expect a stream of `data: {"type":"start"}` → `data: {"type":"chunk",...}` →
`data: {"type":"done"}`. A `401` means the token isn't a signed-in session; a
`500` prints the underlying error (usually a missing `ANTHROPIC_API_KEY`).

Then test the three client scenarios in the UI with the flag set — confirm a
long report streams to completion without a 502/504.

## Notes / limitations

- **Free plan = 150s.** Covers the vast majority of reports; the very largest
  32k-token documents can still approach the ceiling. Upgrade to **Pro (400s)**
  for full headroom. Either way the frontend commits partial output on stream
  close, and the prompt is instructed to stop at a clean section boundary, so it
  degrades gracefully rather than erroring.
- **CPU limit is 2s per request** but does **not** include time waiting on the
  model (network I/O), so streaming generations are unaffected.
- Attachments (image / PDF / text / Word / Excel) are handled identically to the
  Next.js route via `@rocketnew/llm-sdk`.

---

## Document Investigator — migration plan (not yet implemented)

The Document Investigator already avoids the Netlify cap via a **background
function** (`netlify/functions/investigate-background.mts`) that returns `202`
and writes results to `investigation_reports` for the browser to poll. It works,
but the UX is "submit → wait → poll" with **no live streaming**.

If we want the Investigator on the same Supabase footing (and live progress),
the migration is:

1. **New edge function `document-investigator`** mirroring `courtcraft-agent`:
   port the logic from `src/lib/ai/runInvestigation.ts` into
   `scripts/document-investigator-entry.ts` and bundle it the same way
     (`npm run build:edge-agent` pattern) into a single `index.ts`.
2. **Two modes:**
   - *Streaming* (preferred): stream the report to the browser like the chat
     agent (fits within 150s/400s for most reports).
   - *Background* (for the largest jobs): use `EdgeRuntime.waitUntil()` to keep
     running after an early `202`, and write the final report to
     `investigation_reports` — same polling contract the UI already uses, so
     `DocumentInvestigator.tsx` needs no change beyond the endpoint URL.
3. **Frontend flag** `NEXT_PUBLIC_INVESTIGATOR_URL` (same pattern as the chat
   agent) to switch between the Netlify background function and the edge
   function, for a zero-risk rollout.
4. **Retire** `netlify/functions/investigate-background.mts` and the
   `@netlify/functions` dependency once the edge path is verified.

Estimated effort: ~half a day, most of it re-testing the three scenarios end to
end. Recommend doing it **after** the chat agent is confirmed working in
production so we validate the pattern once before repeating it.
