'use client';

import React, { useState, useRef, useEffect } from 'react';
import Icon from '@/components/ui/AppIcon';
import { useJurisdiction, JURISDICTIONS } from '@/contexts/JurisdictionContext';

interface JurisdictionSelectorProps {
  compact?: boolean;
  showLabel?: boolean;
  className?: string;
}

export default function JurisdictionSelector({
  compact = false,
  showLabel = true,
  className = '',
}: JurisdictionSelectorProps) {
  const { countryCode, countryName, regionCode, regionName, country, saving, setJurisdiction } =
    useJurisdiction();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'country' | 'region'>('country');
  const [pendingCountry, setPendingCountry] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setStep('country');
        setPendingCountry(null);
      }
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const selectedCountry = JURISDICTIONS.find((c) => c.code === countryCode);
  const pendingCountryData = pendingCountry
    ? JURISDICTIONS.find((c) => c.code === pendingCountry)
    : null;

  const handleCountrySelect = (code: string) => {
    const c = JURISDICTIONS.find((j) => j.code === code);
    if (!c) return;
    if (c.regions.length > 0) {
      setPendingCountry(code);
      setStep('region');
    } else {
      setJurisdiction(code, null, null);
      setOpen(false);
      setStep('country');
      setPendingCountry(null);
    }
  };

  const handleRegionSelect = (regionCode: string | null) => {
    if (!pendingCountry) return;
    setJurisdiction(pendingCountry, regionCode, null);
    setOpen(false);
    setStep('country');
    setPendingCountry(null);
  };

  const displayFlag = selectedCountry?.flag || '🏴󠁧󠁢󠁥󠁮󠁧󠁿';
  const displayName = compact
    ? (regionName ? `${countryCode} · ${regionName}` : countryName)
    : (regionName ? `${countryName} — ${regionName}` : countryName);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        onClick={() => {
          setOpen(!open);
          setStep('country');
          setPendingCountry(null);
        }}
        className={`flex items-center gap-1.5 rounded-lg border transition-all duration-200 ${
          compact
            ? 'px-2.5 py-1.5 text-xs border-navy-700/40 bg-navy-800/60 hover:border-gold-500/60 text-white/80 hover:text-white' :'px-3 py-2 text-sm border-navy-700/40 bg-navy-800/60 hover:border-gold-500/60 text-white/80 hover:text-white'
        }`}
        title="Change jurisdiction"
      >
        <span className="text-base leading-none">{displayFlag}</span>
        {showLabel && (
          <span className={`font-600 truncate max-w-[160px] ${compact ? 'text-xs' : 'text-sm'}`}>
            {displayName}
          </span>
        )}
        {saving ? (
          <span className="w-3 h-3 border border-gold-400 border-t-transparent rounded-full animate-spin" />
        ) : (
          <Icon name="ChevronDownIcon" size={compact ? 12 : 14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-72 bg-navy-900 border border-navy-700/60 rounded-xl shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-navy-700/40 flex items-center justify-between">
            {step === 'region' && pendingCountryData ? (
              <>
                <button
                  onClick={() => { setStep('country'); setPendingCountry(null); }}
                  className="flex items-center gap-1.5 text-xs text-white/60 hover:text-white transition-colors"
                >
                  <Icon name="ChevronLeftIcon" size={12} />
                  Back
                </button>
                <span className="text-xs font-700 text-white/80 uppercase tracking-wider">
                  {pendingCountryData.flag} {pendingCountryData.name}
                </span>
              </>
            ) : (
              <span className="text-xs font-700 text-white/80 uppercase tracking-wider">
                Select Jurisdiction
              </span>
            )}
            <button
              onClick={() => { setOpen(false); setStep('country'); setPendingCountry(null); }}
              className="text-white/40 hover:text-white transition-colors"
            >
              <Icon name="XMarkIcon" size={14} />
            </button>
          </div>

          {/* Country list */}
          {step === 'country' && (
            <div className="max-h-72 overflow-y-auto">
              {JURISDICTIONS.map((j) => (
                <button
                  key={j.code}
                  onClick={() => handleCountrySelect(j.code)}
                  className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-navy-800/80 transition-colors border-b border-navy-700/20 last:border-0 ${
                    j.code === countryCode ? 'bg-gold-500/10' : ''
                  }`}
                >
                  <span className="text-xl leading-none mt-0.5">{j.flag}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-700 text-white">{j.name}</span>
                      {j.code === countryCode && (
                        <span className="text-xs bg-gold-500/20 text-gold-400 px-1.5 py-0.5 rounded font-600">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/50 mt-0.5 truncate">{j.legalSystem}</p>
                  </div>
                  {j.regions.length > 0 && (
                    <Icon name="ChevronRightIcon" size={14} className="text-white/30 mt-1 flex-shrink-0" />
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Region list */}
          {step === 'region' && pendingCountryData && (
            <div className="max-h-72 overflow-y-auto">
              <button
                onClick={() => handleRegionSelect(null)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-navy-800/80 transition-colors border-b border-navy-700/20 text-white/60 hover:text-white"
              >
                <Icon name="GlobeAltIcon" size={16} className="flex-shrink-0" />
                <span className="text-sm font-600">All regions ({pendingCountryData.name})</span>
              </button>
              {pendingCountryData.regions.map((r) => (
                <button
                  key={r.code}
                  onClick={() => handleRegionSelect(r.code)}
                  className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-navy-800/80 transition-colors border-b border-navy-700/20 last:border-0 ${
                    r.code === regionCode ? 'bg-gold-500/10' : ''
                  }`}
                >
                  <Icon name="MapPinIcon" size={16} className="text-white/40 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-700 text-white">{r.name}</span>
                      {r.code === regionCode && (
                        <span className="text-xs bg-gold-500/20 text-gold-400 px-1.5 py-0.5 rounded font-600">
                          Active
                        </span>
                      )}
                    </div>
                    {r.courtCentres && r.courtCentres.length > 0 && (
                      <p className="text-xs text-white/40 mt-0.5 truncate">
                        {r.courtCentres.slice(0, 3).join(' · ')}
                        {r.courtCentres.length > 3 ? ` +${r.courtCentres.length - 3}` : ''}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-navy-700/40 bg-navy-950/50">
            <p className="text-xs text-white/40 leading-relaxed">
              Jurisdiction affects AI guidance, legislation, document templates, and legal research.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
