# super-agent — Supabase Edge Function

Runs the **admin Super Agent** on Supabase (Deno) instead of the Netlify Next.js
route, so its long multi-round tool-calling + report generation isn't cut off by
Netlify's ~30s synchronous-function cap (which shows up in the browser as
`net::ERR_HTTP2_PROTOCOL_ERROR` after ~1 minute). Supabase Edge Functions allow
**150s (Free)** / **400s (Paid)** of wall-clock **with live streaming**.

It is a build-time port of `src/app/api/admin/ai-agent/route.ts` (the single
source of truth). Same request/response SSE contract, so the existing admin UI
parser works unchanged.

## How the code is organised

- **`index.ts`** — the ONE deployed file: a self-contained, single-file bundle
  you paste into the Supabase Dashboard. **Generated — do not edit.**
- Build source: `src/app/api/admin/ai-agent/route.ts` + `scripts/build-super-agent.mjs`.
  Editing the route and rebuilding keeps the Netlify route and the edge function
  in sync.

## ▶ Deploy via the Supabase Dashboard (GUI — no CLI needed)

**Step 1 — build the single paste-ready file:**

```bash
npm run build:super-agent
```

This regenerates `supabase/functions/super-agent/index.ts` (~180 KB).

**Step 2 — create the function in the dashboard:**
1. Supabase Dashboard → your project → **Edge Functions** → **Create a function**.
2. Name it exactly **`super-agent`**.
3. Open `supabase/functions/super-agent/index.ts`, select **all**, copy, and
   paste it over the entire contents of the editor.
4. **IMPORTANT — turn "Verify JWT" OFF** for this function. The Super Agent
   authenticates with an HS256 `sa_token` (set at admin login, not a Supabase
   JWT) and verifies it *inside* the function with `ADMIN_SESSION_SECRET`. If
   "Verify JWT" is left ON, the Supabase gateway rejects our token before it
   reaches the function.
5. Click **Deploy**.

**Step 3 — add the secrets** (Dashboard → Edge Functions → Secrets):

| Name | Required | Value |
|------|----------|-------|
| `ANTHROPIC_API_KEY` | **Yes** | your Anthropic key (`sk-ant-…`) — the orchestrator model |
| `ADMIN_SESSION_SECRET` | **Yes** | must be the **same** value as the app's `ADMIN_SESSION_SECRET` (this is what the token is signed/verified with) |
| `STRIPE_SECRET_KEY` | optional | enables the Stripe tools |
| `NEXT_PUBLIC_OPENAI_API_KEY` | optional | enables OpenAI tools (moderation, DALL·E, GPT-4o routing) |
| `RESEND_API_KEY` | optional | enables the email tools |
| `NEXT_PUBLIC_PERPLEXITY_API_KEY` | optional | enables Perplexity live-web research |

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are injected
automatically by Supabase — do **not** add them. The core agent + all database
tools work with just the two required secrets; the optional tools degrade
gracefully ("… not configured") until you add their keys.

**Whenever you change the agent** (`src/app/api/admin/ai-agent/route.ts`):
re-run `npm run build:super-agent`, then re-paste `index.ts` and Deploy again.

## Turn it on in the app

**No new Netlify variable is required.** The admin UI derives the function URL
from the `NEXT_PUBLIC_SUPABASE_URL` it already uses:
`<SUPABASE_URL>/functions/v1/super-agent`, reads the `sa_token` cookie that admin
login set, and calls the edge function with it as a Bearer token. There is **no
dedicated app-domain auth endpoint** — all heavy work runs on Supabase.

⚠️ **Ordering matters.** Because `NEXT_PUBLIC_SUPABASE_URL` is already set, the
moment you redeploy the frontend it will call the edge function. So **deploy +
smoke-test the `super-agent` function FIRST**, then redeploy the frontend.

**Rollback / staged rollout:** set one Netlify env var to force the old Netlify
route, then redeploy the frontend:

```
NEXT_PUBLIC_SUPER_AGENT_URL=/api/admin/ai-agent
```

(You can also point `NEXT_PUBLIC_SUPER_AGENT_URL` at a fully custom function URL.)

## Smoke test (before flipping to the edge function)

```bash
# 1) Mint a token (must use the SAME ADMIN_SESSION_SECRET you set as a secret):
TOKEN=$(ADMIN_SESSION_SECRET='<your secret>' node -e 'const c=require("crypto");const s=process.env.ADMIN_SESSION_SECRET;const b=(o)=>Buffer.from(typeof o==="string"?o:JSON.stringify(o)).toString("base64url");const n=Math.floor(Date.now()/1000);const d=b({alg:"HS256",typ:"JWT"})+"."+b({scope:"super-agent",iat:n,exp:n+600});console.log(d+"."+c.createHmac("sha256",s).update(d).digest("base64url"))')

# 2) Call the function:
REF="<YOUR_PROJECT_REF>"
curl -N -X POST "https://$REF.supabase.co/functions/v1/super-agent" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"What is 2+2? One sentence, no tools."}],"mode":"standard"}'
```

Expect a stream of `data: {"type":"status"…}` → `data: {"type":"done"…}`. A `401`
means the token/secret don't match or "Verify JWT" is still ON; a `500` prints
the underlying error (usually a missing `ANTHROPIC_API_KEY`).

## Notes / limitations

- **Free plan = 150s.** Covers most Super Agent runs; the very largest deep-mode
  jobs (many tool rounds + long reports) can approach the ceiling. Upgrade to
  **Pro (400s)** for full headroom. This is still a large improvement over
  Netlify's ~30s cap.
- **Filesystem / code-intelligence tools are inert here.** The tools that read or
  write project files (list/read/patch source, migrations, edge functions) have
  no repo to act on when running on Supabase — they return "not found"/no-op.
  (They also don't work on Netlify production, whose filesystem is ephemeral and
  read-only, so this is not a regression.) All API-based tools — Stripe, OpenAI,
  Resend, Perplexity, Supabase queries, diagnostics, health checks — work fully.
- **Auth model:** admin login sets a JS-readable, Super-Agent-scoped `sa_token`
  cookie (8h HS256 JWT) → the admin UI forwards it as `Authorization: Bearer` →
  verified inside the edge function with `ADMIN_SESSION_SECRET`. No app-domain
  auth endpoint. (Admins who logged in before this change should sign out and
  back in once to receive the `sa_token`.)
