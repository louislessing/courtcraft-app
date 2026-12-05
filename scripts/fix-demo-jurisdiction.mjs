// One-off maintenance script: reset the demo accounts' jurisdiction to
// England & Wales so demos/tests reflect the primary (E&W) use case rather
// than a previously-saved Scotland setting. Safe to re-run (idempotent upsert).
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_EMAILS = [
  'demo1@courtcraft.io',
  'demo2@courtcraft.io',
  'demo3@courtcraft.io',
  'demo4@courtcraft.io',
  'demo5@courtcraft.io',
];

// Resolve demo user ids from auth.
const { data: list, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
if (listErr) { console.error('listUsers error:', listErr.message); process.exit(1); }

const demoUsers = list.users.filter((u) => DEMO_EMAILS.includes((u.email || '').toLowerCase()));
console.log('Found demo users:', demoUsers.map((u) => u.email));

for (const u of demoUsers) {
  const { error } = await supabase.from('user_jurisdictions').upsert(
    {
      user_id: u.id,
      country_code: 'EW',
      country_name: 'England & Wales',
      region_code: null,
      region_name: null,
      court_centre: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  console.log(`${u.email}: ${error ? 'ERROR ' + error.message : 'set to England & Wales'}`);
}

console.log('Done.');
