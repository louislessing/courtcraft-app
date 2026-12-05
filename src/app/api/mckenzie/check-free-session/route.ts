import { NextRequest, NextResponse } from 'next/server';

// This route has been removed as part of the free session removal.
// Free sessions are no longer offered.
export async function GET(_req: NextRequest) {
  return NextResponse.json({ eligible: false, removed: true }, { status: 410 });
}
