import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'CourtCraft Advocate',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/payment/failure`,
  },
};

export default function PaymentFailureLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}