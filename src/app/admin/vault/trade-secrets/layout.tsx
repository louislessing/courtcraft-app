import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Trade Secrets Register | CourtCraft Advocate Admin Vault',
  robots: { index: false, follow: false },
};

export default function TradeSecretsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
