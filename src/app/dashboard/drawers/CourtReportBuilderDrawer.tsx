'use client';

import React, { useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveCase } from '@/contexts/ActiveCaseContext';
import { useDashboardToolsContext } from '@/lib/hooks/useDashboardToolsContext';
import CourtReportBuilder from '@/components/CourtReportBuilder';
import CaseChronologyBuilder from '@/components/CaseChronologyBuilder';
import Icon from '@/components/ui/AppIcon';

type ActiveTool = 'report' | 'chronology';

export default function CourtReportBuilderDrawer() {
  const { user, profile } = useAuth();
  const { activeCase } = useActiveCase();
  const { fetchAllToolsContext } = useDashboardToolsContext(user?.id, activeCase?.id ?? null);
  const [activeTool, setActiveTool] = useState<ActiveTool>('report');

  const caseContext = useMemo(() => {
    if (!activeCase) return null;
    return {
      caseId: activeCase?.id,
      caseTitle: activeCase?.title,
      caseNumber: activeCase?.case_number,
      caseType: activeCase?.case_type,
      courtName: activeCase?.court_name,
      applicantName: activeCase?.applicant_name,
      respondentName: activeCase?.respondent_name,
      caseStatus: activeCase?.status,
    };
  }, [activeCase]);

  return (
    <div className="drawer-tool-wrapper flex flex-col gap-4">
      {/* Tool switcher tabs */}
      <div className="flex rounded-xl border border-gray-200 bg-gray-50 p-1 gap-1">
        <button
          onClick={() => setActiveTool('report')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-700 transition-all cursor-pointer ${
            activeTool === 'report' ? 'bg-white shadow-sm text-navy-900 border border-gray-200' : 'text-navy-500 hover:text-navy-700'
          }`}
        >
          <Icon
            name="DocumentCheckIcon"
            size={13}
            className={activeTool === 'report' ? 'text-blue-600' : 'text-navy-400'}
          />
          Court Report Builder
        </button>
        <button
          onClick={() => setActiveTool('chronology')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-700 transition-all cursor-pointer ${
            activeTool === 'chronology' ? 'bg-white shadow-sm text-navy-900 border border-gray-200' : 'text-navy-500 hover:text-navy-700'
          }`}
        >
          <Icon
            name="TableCellsIcon"
            size={13}
            className={activeTool === 'chronology' ? 'text-purple-600' : 'text-navy-400'}
          />
          Case Chronology
          <span
            className="px-1.5 py-0.5 rounded-full text-white font-700"
            style={{ fontSize: '8px', background: 'linear-gradient(135deg, #7c3aed, #4f46e5)' }}
          >
            NEW
          </span>
        </button>
      </div>

      {/* Active tool */}
      {activeTool === 'report' ? (
        <CourtReportBuilder
          caseContext={caseContext}
          fetchAllToolsContext={fetchAllToolsContext}
          userEmail={user?.email}
          userName={profile?.full_name}
          supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL}
        />
      ) : (
        <CaseChronologyBuilder
          caseContext={caseContext}
          fetchAllToolsContext={fetchAllToolsContext}
          userId={user?.id}
          userName={profile?.full_name}
          supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL}
        />
      )}
    </div>
  );
}
