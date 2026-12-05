// Canonical demo account credentials — single source of truth.
// Both /api/auth/provision-demo and /api/admin/demo-accounts import from here.
// Updating a password here is enough; the sign-in flow auto-provisions on first failure.

export type DemoAccount = { email: string; password: string; name: string };

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { email: 'demo1@courtcraft.io', password: 'Demo2026!', name: 'Demo User 1' },
  { email: 'demo2@courtcraft.io', password: 'CourtCraft2024!', name: 'Demo User 2' },
  { email: 'demo3@courtcraft.io', password: 'CourtCraft2024!', name: 'Demo User 3' },
  { email: 'demo4@courtcraft.io', password: 'CourtCraft2024!', name: 'Demo User 4' },
  { email: 'demo5@courtcraft.io', password: 'CourtCraft2024!', name: 'Demo User 5' },
] as const;

export const LEGACY_DEMO: DemoAccount = {
  email: 'demo@courtcraft.io',
  password: 'Demo1234!',
  name: 'Demo User',
};

export const isDemoEmail = (email: string): boolean => {
  const lower = email.trim().toLowerCase();
  return lower.endsWith('@courtcraft.io') && /^demo\d*@courtcraft\.io$/.test(lower);
};
