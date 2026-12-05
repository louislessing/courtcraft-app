'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface ActiveCase {
  id: string;
  title: string;
  case_number?: string;
  case_type?: string;
  court_name?: string;
  applicant_name?: string;
  respondent_name?: string;
  status?: string;
  notes?: string;
}

interface ActiveCaseContextValue {
  activeCase: ActiveCase | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setActiveCase: (c: ActiveCase | null) => void;
}

const ActiveCaseContext = createContext<ActiveCaseContextValue>({
  activeCase: null,
  loading: true,
  refresh: async () => {},
  setActiveCase: () => {},
});

export function ActiveCaseProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const supabase = createClient();
  const [activeCase, setActiveCaseState] = useState<ActiveCase | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchActiveCase = useCallback(async () => {
    if (!user) {
      setActiveCaseState(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await supabase
        .from('cases')
        .select('id, title, case_number, case_type, court_name, applicant_name, respondent_name, status, notes')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();
      setActiveCaseState(data || null);
    } catch {
      setActiveCaseState(null);
    } finally {
      setLoading(false);
    }
  }, [user, supabase]);

  useEffect(() => {
    fetchActiveCase();
  }, [fetchActiveCase]);

  const setActiveCase = useCallback((c: ActiveCase | null) => {
    setActiveCaseState(c);
  }, []);

  return (
    <ActiveCaseContext.Provider value={{ activeCase, loading, refresh: fetchActiveCase, setActiveCase }}>
      {children}
    </ActiveCaseContext.Provider>
  );
}

export function useActiveCase() {
  return useContext(ActiveCaseContext);
}
