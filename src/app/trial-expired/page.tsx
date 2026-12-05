import { redirect } from 'next/navigation';

// The 7-day free trial was removed from the platform, so there is no
// "trial expired" state anymore. Anyone landing here (e.g. an old bookmark or
// link) is sent straight to the dashboard.
export default function TrialExpiredPage() {
  redirect('/dashboard');
}
