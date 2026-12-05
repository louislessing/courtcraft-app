/**
 * Instant navigation fallback for the dashboard route.
 *
 * Next.js renders this immediately when navigating to /dashboard (or any
 * dashboard sub-route) while the page's data/RSC payload streams in. Without
 * it, the previous screen (e.g. the sign-in "Loading your dashboard…" overlay)
 * stays mounted until the destination is fully ready, which made the app look
 * stuck during the post-login transition.
 */
export default function DashboardLoading() {
  return (
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '14px',
      }}
    >
      <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: 'rgba(26,53,96,0.6)' }}>
        Loading…
      </p>
    </div>
  );
}
