'use client';

import React, { Suspense, lazy } from 'react';

// LiveChatWidget supports two modes:
//  - default: floating bottom-right bubble (used by the global layout)
//  - inline:  always-open panel that fills its container (used here)
// We render it in `inline` mode so the drawer body actually contains the chat
// panel, instead of opening an unrelated fixed-positioned bubble outside it.

const LiveChatWidget = lazy(() => import('@/components/LiveChatWidget'));

export default function LiveChatDrawer() {
  return (
    <div className="drawer-tool-wrapper" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Suspense fallback={<div className="p-6 text-sm text-gray-400">Loading chat…</div>}>
        <LiveChatWidget inline />
      </Suspense>
    </div>
  );
}
