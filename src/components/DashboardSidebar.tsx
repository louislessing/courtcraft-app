'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';
import { createClient } from '@/lib/supabase/client';

export interface SidebarTool {
  id: string;
  icon: string;
  label: string;
}

interface DashboardSidebarProps {
  /** Which nav link is currently active (matched by href) */
  activePath: string;
  /** User display name shown in the profile block */
  displayName?: string;
  /** Whether the mobile sidebar is open */
  open: boolean;
  /** Called when the sidebar should close (mobile) */
  onClose: () => void;
  /** Optional tool shortcuts rendered under the "Tools" section */
  tools?: SidebarTool[];
  /** Called when a tool shortcut is clicked */
  onToolClick?: (id: string) => void;
  /** Optional extra content rendered at the bottom of the nav (e.g. saved documents) */
  bottomSlot?: React.ReactNode;
}

const NAV_LINKS = [
  { icon: 'Squares2X2Icon', label: 'Dashboard', href: '/dashboard' },
  { icon: 'DocumentTextIcon', label: 'Document Builder', href: '/document-builder' },
  { icon: 'FolderOpenIcon', label: 'Case Management', href: '/case-management' },
  { icon: 'ClipboardDocumentListIcon', label: 'Filing Tracker', href: '/court-filing-tracker' },
  { icon: 'BookOpenIcon', label: 'Resources', href: '/resources' },
  { icon: 'ClipboardDocumentCheckIcon', label: 'Case Intake', href: '/case-intake' },
];

const ACCOUNT_LINKS = [
  { icon: 'UserCircleIcon', label: 'Profile', href: '/profile' },
  { icon: 'Cog6ToothIcon', label: 'Settings', href: '/settings' },
  { icon: 'ArrowRightOnRectangleIcon', label: 'Sign Out', href: '/dashboard/sign-out' },
];

function SignOutButton({ onClose }: { onClose: () => void }) {
  const router = useRouter();

  const handleSignOut = async () => {
    onClose();
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/sign-in');
  };

  return (
    <button
      onClick={handleSignOut}
      className="flex items-center gap-3 px-3 py-2.5 rounded-xl mb-0.5 text-xs font-600 transition-all duration-200 w-full text-left text-red-500 hover:text-red-600 hover:bg-red-50"
    >
      <Icon name="ArrowRightOnRectangleIcon" size={14} className="text-red-400" />
      <span className="flex-1">Sign Out</span>
    </button>
  );
}

export default function DashboardSidebar({
  activePath,
  displayName,
  open,
  onClose,
  tools,
  onToolClick,
  bottomSlot,
}: DashboardSidebarProps) {
  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black bg-opacity-40 z-30 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 bg-white border-r border-gray-200 flex flex-col transition-transform duration-300 ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{ width: 'min(256px, 85vw)' }}
      >
        {/* ── Logo ── */}
        <div className="h-16 px-5 flex items-center justify-between flex-shrink-0 border-b border-gray-200">
          <Link href="/homepage" className="flex items-center gap-2.5" onClick={onClose}>
            <AppLogo size={32} iconName="ScaleIcon" />
            <span className="font-display font-900 text-sm text-gray-900 tracking-tight">
              Court<span className="text-gold-500">Craft</span>
            </span>
          </Link>
          <button
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            onClick={onClose}
          >
            <Icon name="XMarkIcon" size={18} className="text-gray-500" />
          </button>
        </div>

        {/* ── User profile block ── */}
        {displayName && (
          <div className="px-4 py-4 flex-shrink-0 border-b border-gray-200">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center">
                <Icon name="UserCircleIcon" size={16} className="text-gray-400" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-700 text-gray-900 text-sm leading-tight tracking-tight truncate">
                  {displayName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-gray-400" style={{ fontSize: '10px' }}>Member</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Navigation ── */}
        <nav className="flex-1 px-3 py-5 overflow-y-auto">
          <p className="px-2 mb-3 text-gray-400 uppercase tracking-widest font-900" style={{ fontSize: '9px' }}>
            Navigation
          </p>
          {NAV_LINKS.map((link) => {
            const isActive = activePath === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={onClose}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl mb-0.5 text-xs font-700 transition-all duration-200 whitespace-nowrap ${
                  isActive
                    ? 'bg-gold-500/10 text-gold-600 border border-gold-500/20' :'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Icon
                  name={link.icon as any}
                  size={14}
                  className={isActive ? 'text-gold-600' : 'text-gray-400'}
                />
                <span>{link.label}</span>
              </Link>
            );
          })}

          {/* ── Tools section (optional) ── */}
          {tools && tools.length > 0 && (
            <>
              <p className="px-2 mt-6 mb-3 text-gray-400 uppercase tracking-widest font-700" style={{ fontSize: '9px' }}>
                Tools
              </p>
              {tools.map((t) => (
                <button
                  key={t.id}
                  onClick={() => { onClose(); onToolClick?.(t.id); }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl mb-0.5 text-xs font-700 transition-all duration-200 whitespace-nowrap w-full text-left text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                >
                  <Icon name={t.icon as any} size={14} className="text-gray-400" />
                  <span className="flex-1">{t.label}</span>
                </button>
              ))}
            </>
          )}

          {/* ── Account ── */}
          <p className="px-2 mt-6 mb-3 text-gray-400 uppercase tracking-widest font-700" style={{ fontSize: '9px' }}>
            Account
          </p>
          {ACCOUNT_LINKS.map((link) => {
            const isSignOut = link.href === '/dashboard/sign-out';
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={onClose}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl mb-0.5 text-xs font-600 transition-all duration-200 ${
                  isSignOut
                    ? 'text-red-500 hover:text-red-600 hover:bg-red-50' :'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Icon
                  name={link.icon as any}
                  size={14}
                  className={isSignOut ? 'text-red-400' : 'text-gray-400'}
                />
                <span className="flex-1">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* ── Optional bottom slot (e.g. saved documents) ── */}
        {bottomSlot && (
          <div className="border-t border-gray-200">
            {bottomSlot}
          </div>
        )}
      </aside>
    </>
  );
}
