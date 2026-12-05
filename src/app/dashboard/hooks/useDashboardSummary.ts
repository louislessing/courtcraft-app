'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';

export interface NextHearing {
  id: string;
  event_title: string;
  event_date: string;
  event_type: string | null;
  location: string | null;
  is_urgent: boolean;
  case_title?: string;
  days_until: number;
}

export interface ActivityItem {
  id: string;
  type: 'timeline' | 'contact' | 'document' | 'filing';
  title: string;
  subtitle: string;
  timestamp: string;
  badge?: string;
  badgeVariant?: 'gold' | 'green' | 'red' | 'blue';
}

export interface DashboardSummaryData {
  userName: string;
  activeCasesCount: number;
  upcomingHearingsCount: number;
  documentsCount: number;
  vaultFilesCount: number;
  nextHearing: NextHearing | null;
  recentActivity: ActivityItem[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

function getDaysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatRelativeTime(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function useDashboardSummary(): DashboardSummaryData {
  const [data, setData] = useState<Omit<DashboardSummaryData, 'loading' | 'error' | 'refetch'>>({
    userName: '',
    activeCasesCount: 0,
    upcomingHearingsCount: 0,
    documentsCount: 0,
    vaultFilesCount: 0,
    nextHearing: null,
    recentActivity: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const user = await getSafeUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const uid = user.id;
      const today = new Date().toISOString().split('T')[0];

      const [
        profileRes,
        casesRes,
        hearingsRes,
        nextHearingRes,
        docsRes,
        vaultRes,
        timelineRes,
        contactRes,
        filingRes,
      ] = await Promise.all([
        supabase
          .from('user_profiles')
          .select('full_name')
          .eq('id', uid)
          .single(),
        supabase
          .from('cases')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid)
          .eq('status', 'active'),
        supabase
          .from('court_dates')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid)
          .gte('event_date', today),
        supabase
          .from('court_dates')
          .select('id, event_title, event_date, event_type, location, is_urgent, case_id')
          .eq('user_id', uid)
          .gte('event_date', today)
          .order('event_date', { ascending: true })
          .limit(1),
        supabase
          .from('documents')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid),
        supabase
          .from('file_uploads')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid)
          .eq('context', 'vault'),
        supabase
          .from('timeline_events')
          .select('id, title, description, event_date, importance, created_at')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(4),
        supabase
          .from('contact_logs')
          .select('id, contact_date, contact_type, child_name, notes, created_at')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(3),
        supabase
          .from('court_filings')
          .select('id, document_title, document_type, submission_date, response_status, created_at')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(3),
      ]);

      // Resolve next hearing case title if available
      let nextHearing: NextHearing | null = null;
      if (nextHearingRes.data && nextHearingRes.data.length > 0) {
        const h = nextHearingRes.data[0];
        let caseTitle: string | undefined;
        if (h.case_id) {
          const { data: caseData } = await supabase
            .from('cases')
            .select('title')
            .eq('id', h.case_id)
            .single();
          caseTitle = caseData?.title;
        }
        nextHearing = {
          id: h.id,
          event_title: h.event_title,
          event_date: h.event_date,
          event_type: h.event_type,
          location: h.location,
          is_urgent: h.is_urgent ?? false,
          case_title: caseTitle,
          days_until: getDaysUntil(h.event_date),
        };
      }

      // Build recent activity feed
      const activityItems: ActivityItem[] = [];

      (timelineRes.data ?? []).forEach((e) => {
        activityItems.push({
          id: `timeline-${e.id}`,
          type: 'timeline',
          title: e.title,
          subtitle: e.description ?? 'Timeline event recorded',
          timestamp: e.created_at,
          badge: e.importance === 'high' ? 'High' : e.importance === 'low' ? 'Low' : undefined,
          badgeVariant: e.importance === 'high' ? 'red' : e.importance === 'low' ? 'blue' : undefined,
        });
      });

      (contactRes.data ?? []).forEach((c) => {
        activityItems.push({
          id: `contact-${c.id}`,
          type: 'contact',
          title: c.child_name ? `Contact — ${c.child_name}` : 'Contact logged',
          subtitle: `${c.contact_type}${c.notes ? ` · ${c.notes.slice(0, 60)}` : ''}`,
          timestamp: c.created_at,
          badge: 'Contact',
          badgeVariant: 'green',
        });
      });

      (filingRes.data ?? []).forEach((f) => {
        const statusVariant: Record<string, 'gold' | 'green' | 'red' | 'blue'> = {
          pending: 'gold',
          acknowledged: 'blue',
          accepted: 'green',
          rejected: 'red',
          awaiting_hearing: 'blue',
          decided: 'green',
        };
        activityItems.push({
          id: `filing-${f.id}`,
          type: 'filing',
          title: f.document_title,
          subtitle: `${f.document_type} · Filed ${f.submission_date}`,
          timestamp: f.created_at,
          badge: f.response_status.replace(/_/g, ' '),
          badgeVariant: statusVariant[f.response_status] ?? 'gold',
        });
      });

      // Sort by timestamp descending, take top 6
      activityItems.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      const recentActivity = activityItems.slice(0, 6).map((item) => ({
        ...item,
        timestamp: formatRelativeTime(item.timestamp),
      }));

      setData({
        userName: profileRes.data?.full_name ?? user.email?.split('@')[0] ?? 'there',
        activeCasesCount: casesRes.count ?? 0,
        upcomingHearingsCount: hearingsRes.count ?? 0,
        documentsCount: docsRes.count ?? 0,
        vaultFilesCount: vaultRes.count ?? 0,
        nextHearing,
        recentActivity,
      });
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { ...data, loading, error, refetch: fetchData };
}
