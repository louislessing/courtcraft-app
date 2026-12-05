'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';
import Link from 'next/link';

export default function SignOutPage() {
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'signing-out' | 'done'>('idle');

  const handleSignOut = async () => {
    setStatus('signing-out');
    const supabase = createClient();
    await supabase?.auth?.signOut();
    setStatus('done');
    setTimeout(() => {
      router?.push('/sign-in');
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 w-full max-w-md text-center">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <AppLogo size={36} iconName="ScaleIcon" />
          <span className="font-display font-900 text-base text-gray-900 tracking-tight">
            Court<span className="text-gold-500">Craft</span>
          </span>
        </div>

        {status === 'done' ? (
          <>
            <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-5">
              <Icon name="CheckCircleIcon" size={28} className="text-emerald-500" />
            </div>
            <h1 className="font-display font-800 text-xl text-gray-900 mb-2">
              Signed out successfully
            </h1>
            <p className="text-sm text-gray-500">
              Redirecting you to the sign-in page…
            </p>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-5">
              <Icon name="ArrowRightOnRectangleIcon" size={28} className="text-red-400" />
            </div>
            <h1 className="font-display font-800 text-xl text-gray-900 mb-2">
              Sign out of CourtCraft?
            </h1>
            <p className="text-sm text-gray-500 mb-8">
              You will be returned to the sign-in page. Any unsaved work may be lost.
            </p>

            <div className="flex flex-col gap-3">
              <button
                onClick={handleSignOut}
                disabled={status === 'signing-out'}
                className="w-full py-3 px-6 rounded-xl bg-red-500 hover:bg-red-600 disabled:opacity-60 text-white font-700 text-sm transition-colors flex items-center justify-center gap-2"
              >
                {status === 'signing-out' ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Signing out…
                  </>
                ) : (
                  <>
                    <Icon name="ArrowRightOnRectangleIcon" size={16} className="text-white" />
                    Yes, sign me out
                  </>
                )}
              </button>

              <Link
                href="/dashboard"
                className="w-full py-3 px-6 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-700 text-sm transition-colors text-center"
              >
                Cancel — go back to Dashboard
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
