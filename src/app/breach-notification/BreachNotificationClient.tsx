'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import toast from 'react-hot-toast';

interface IncidentLog {
  id: string;
  incident_ref: string;
  detected_at: string;
  reported_by: string;
  breach_type: string;
  data_categories: string[];
  individuals_affected: number | null;
  risk_level: string;
  ico_notified: boolean;
  ico_notification_at: string | null;
  ico_reference: string | null;
  individuals_notified: boolean;
  status: string;
  description: string;
  remediation_steps: string | null;
  created_at: string;
}

const BREACH_TYPES = [
  'Unauthorised access',
  'Accidental disclosure',
  'Data loss / theft',
  'System compromise',
  'Third-party processor breach',
  'Ransomware / malware',
  'Insider threat',
  'Other',
];

const DATA_CATEGORY_OPTIONS = [
  'Account data (name, email)',
  'Case data (court proceedings)',
  'Domestic abuse disclosures',
  'Health data',
  'Child welfare data',
  'Financial data',
  'AI conversation history',
  'Authentication credentials',
  'Payment data',
];

const RISK_LEVELS = ['Low', 'Medium', 'High', 'Critical'];

export default function BreachNotificationClient() {
  const { user } = useAuth();
  const supabase = useMemo(() => createClient(), []);

  const [incidents, setIncidents] = useState<IncidentLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    breach_type: '',
    data_categories: [] as string[],
    individuals_affected: '',
    risk_level: 'Medium',
    description: '',
    remediation_steps: '',
    ico_notified: false,
    ico_reference: '',
    individuals_notified: false,
  });

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('breach_incident_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (!error && data) setIncidents(data);
    } catch {
      // Table may not exist yet
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !form.breach_type || !form.description) {
      toast.error('Please fill in all required fields');
      return;
    }
    setSubmitting(true);
    try {
      const ref = `CC-BREACH-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      const { error } = await supabase.from('breach_incident_log').insert({
        incident_ref: ref,
        detected_at: new Date().toISOString(),
        reported_by: user.email || user.id,
        breach_type: form.breach_type,
        data_categories: form.data_categories,
        individuals_affected: form.individuals_affected ? parseInt(form.individuals_affected) : null,
        risk_level: form.risk_level,
        description: form.description,
        remediation_steps: form.remediation_steps || null,
        ico_notified: form.ico_notified,
        ico_notification_at: form.ico_notified ? new Date().toISOString() : null,
        ico_reference: form.ico_reference || null,
        individuals_notified: form.individuals_notified,
        status: 'open',
      });
      if (error) throw error;
      toast.success(`Incident logged: ${ref}`);
      setShowForm(false);
      setForm({
        breach_type: '',
        data_categories: [],
        individuals_affected: '',
        risk_level: 'Medium',
        description: '',
        remediation_steps: '',
        ico_notified: false,
        ico_reference: '',
        individuals_notified: false,
      });
      loadIncidents();
    } catch (err: any) {
      toast.error(err.message || 'Failed to log incident');
    } finally {
      setSubmitting(false);
    }
  }, [user, supabase, form, loadIncidents]);

  const riskColor = (level: string) => {
    switch (level) {
      case 'Critical': return 'bg-red-100 text-red-800 border-red-200';
      case 'High': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'Medium': return 'bg-amber-100 text-amber-800 border-amber-200';
      default: return 'bg-green-100 text-green-800 border-green-200';
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'closed': return 'bg-green-100 text-green-800 border-green-200';
      case 'in_progress': return 'bg-blue-100 text-blue-800 border-blue-200';
      default: return 'bg-amber-100 text-amber-800 border-amber-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Incident Log Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-display font-800 text-navy-900">Internal Incident Log</h2>
          <p className="text-xs text-navy-500 mt-1">
            Article 33(5) UK GDPR — all breaches must be documented regardless of ICO notification requirement
          </p>
        </div>
        {user && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-700 hover:bg-navy-800 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Log Incident
          </button>
        )}
      </div>

      {/* New Incident Form */}
      {showForm && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="font-display font-700 text-navy-900">Log New Incident</h3>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-700 text-navy-700 mb-1.5">Breach Type *</label>
                <select
                  value={form.breach_type}
                  onChange={(e) => setForm((f) => ({ ...f, breach_type: e.target.value }))}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-navy-900 bg-white focus:outline-none focus:ring-2 focus:ring-gold-400"
                >
                  <option value="">Select type…</option>
                  {BREACH_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-700 text-navy-700 mb-1.5">Risk Level *</label>
                <select
                  value={form.risk_level}
                  onChange={(e) => setForm((f) => ({ ...f, risk_level: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-navy-900 bg-white focus:outline-none focus:ring-2 focus:ring-gold-400"
                >
                  {RISK_LEVELS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-700 text-navy-700 mb-1.5">Data Categories Affected</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DATA_CATEGORY_OPTIONS.map((cat) => (
                  <label key={cat} className="flex items-center gap-2 text-xs text-navy-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.data_categories.includes(cat)}
                      onChange={(e) => {
                        setForm((f) => ({
                          ...f,
                          data_categories: e.target.checked
                            ? [...f.data_categories, cat]
                            : f.data_categories.filter((c) => c !== cat),
                        }));
                      }}
                      className="w-3.5 h-3.5 rounded border-gray-300 text-gold-600"
                    />
                    {cat}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-700 text-navy-700 mb-1.5">Approximate Individuals Affected</label>
              <input
                type="number"
                value={form.individuals_affected}
                onChange={(e) => setForm((f) => ({ ...f, individuals_affected: e.target.value }))}
                placeholder="e.g. 50"
                min="0"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-navy-900 bg-white focus:outline-none focus:ring-2 focus:ring-gold-400"
              />
            </div>

            <div>
              <label className="block text-xs font-700 text-navy-700 mb-1.5">Description of Breach *</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                required
                rows={3}
                placeholder="Describe what happened, how it was discovered, and what data was affected…"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-navy-900 bg-white focus:outline-none focus:ring-2 focus:ring-gold-400 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-700 text-navy-700 mb-1.5">Remediation Steps Taken</label>
              <textarea
                value={form.remediation_steps}
                onChange={(e) => setForm((f) => ({ ...f, remediation_steps: e.target.value }))}
                rows={2}
                placeholder="Steps taken to contain and remediate the breach…"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-navy-900 bg-white focus:outline-none focus:ring-2 focus:ring-gold-400 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm text-navy-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.ico_notified}
                    onChange={(e) => setForm((f) => ({ ...f, ico_notified: e.target.checked }))}
                    className="w-4 h-4 rounded border-gray-300 text-gold-600"
                  />
                  ICO has been notified (Article 33)
                </label>
                <label className="flex items-center gap-2 text-sm text-navy-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.individuals_notified}
                    onChange={(e) => setForm((f) => ({ ...f, individuals_notified: e.target.checked }))}
                    className="w-4 h-4 rounded border-gray-300 text-gold-600"
                  />
                  Affected individuals notified (Article 34)
                </label>
              </div>
              {form.ico_notified && (
                <div>
                  <label className="block text-xs font-700 text-navy-700 mb-1.5">ICO Reference Number</label>
                  <input
                    type="text"
                    value={form.ico_reference}
                    onChange={(e) => setForm((f) => ({ ...f, ico_reference: e.target.value }))}
                    placeholder="e.g. IC-123456-ABCDE"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-navy-900 bg-white focus:outline-none focus:ring-2 focus:ring-gold-400"
                  />
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 px-4 rounded-xl bg-navy-900 text-white text-sm font-700 hover:bg-navy-800 transition-colors disabled:opacity-50"
              >
                {submitting ? 'Logging…' : 'Log Incident'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-navy-700 text-sm font-600 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Incident Log Table */}
      <div className="rounded-2xl border border-gray-200 overflow-hidden">
        <div className="bg-gray-50 border-b border-gray-200 px-6 py-3 flex items-center justify-between">
          <p className="text-xs font-700 text-navy-700 uppercase tracking-wider">Incident Register</p>
          <p className="text-xs text-navy-500">Retained for minimum 3 years (ICO requirement)</p>
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <div className="w-6 h-6 border-2 border-gold-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-navy-500">Loading incident log…</p>
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <p className="text-sm font-700 text-navy-900 mb-1">No incidents recorded</p>
            <p className="text-xs text-navy-500">All personal data breaches must be logged here, even if ICO notification is not required.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-navy-900 text-white">
                  <th className="text-left px-4 py-3 font-600">Ref</th>
                  <th className="text-left px-4 py-3 font-600">Detected</th>
                  <th className="text-left px-4 py-3 font-600">Type</th>
                  <th className="text-left px-4 py-3 font-600">Risk</th>
                  <th className="text-left px-4 py-3 font-600">ICO Notified</th>
                  <th className="text-left px-4 py-3 font-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {incidents.map((incident) => (
                  <tr key={incident.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-700 text-navy-900">{incident.incident_ref}</td>
                    <td className="px-4 py-3 text-navy-600">
                      {new Date(incident.detected_at).toLocaleDateString('en-GB')}
                    </td>
                    <td className="px-4 py-3 text-navy-600">{incident.breach_type}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full border font-600 ${riskColor(incident.risk_level)}`}>
                        {incident.risk_level}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {incident.ico_notified ? (
                        <span className="text-green-700 font-600">✓ Yes{incident.ico_reference ? ` (${incident.ico_reference})` : ''}</span>
                      ) : (
                        <span className="text-navy-400">No</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full border font-600 capitalize ${statusColor(incident.status)}`}>
                        {incident.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 72-Hour Clock Warning */}
      <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-red-100 flex items-center justify-center mt-0.5">
          <svg className="w-4 h-4 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-700 text-red-900 mb-1">72-Hour Clock</p>
          <p className="text-xs text-red-800 leading-relaxed">
            The 72-hour notification window starts from the moment CourtCraft Advocate becomes <em>aware</em> of a
            breach — not when it is confirmed. If you discover a potential breach, log it immediately and begin the
            assessment process. Do not wait for full confirmation before starting the clock.
          </p>
          <a
            href="https://ico.org.uk/for-organisations/report-a-breach/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 mt-2 text-xs font-700 text-red-700 hover:text-red-900 underline"
          >
            Report to ICO now →
          </a>
        </div>
      </div>
    </div>
  );
}
