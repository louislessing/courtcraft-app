'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

// ─── Jurisdiction Data ────────────────────────────────────────────────────────

export interface JurisdictionRegion {
  code: string;
  name: string;
  courtCentres?: string[];
}

export interface JurisdictionCountry {
  code: string;
  name: string;
  flag: string;
  legalSystem: string;
  primaryLegislation: string[];
  regions: JurisdictionRegion[];
  systemPromptKey: string;
}

export const JURISDICTIONS: JurisdictionCountry[] = [
  {
    code: 'EW',
    name: 'England & Wales',
    flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    legalSystem: 'English common law — Family Court (unified)',
    primaryLegislation: [
      'Children Act 1989',
      'Matrimonial Causes Act 1973',
      'Family Law Act 1996',
      'Family Procedure Rules 2010',
      'Divorce, Dissolution and Separation Act 2020',
    ],
    systemPromptKey: 'EW',
    regions: [
      { code: 'EW-LON', name: 'London (Principal Registry)', courtCentres: ['Principal Registry of the Family Division', 'Central Family Court'] },
      { code: 'EW-SE', name: 'South East', courtCentres: ['Brighton', 'Guildford', 'Oxford', 'Reading', 'Milton Keynes'] },
      { code: 'EW-SW', name: 'South West', courtCentres: ['Bristol', 'Exeter', 'Plymouth', 'Swindon', 'Truro'] },
      { code: 'EW-EM', name: 'East Midlands', courtCentres: ['Derby', 'Leicester', 'Lincoln', 'Northampton', 'Nottingham'] },
      { code: 'EW-WM', name: 'West Midlands', courtCentres: ['Birmingham', 'Coventry', 'Stoke-on-Trent', 'Wolverhampton'] },
      { code: 'EW-NW', name: 'North West', courtCentres: ['Manchester', 'Liverpool', 'Preston', 'Chester', 'Blackpool'] },
      { code: 'EW-NE', name: 'North East', courtCentres: ['Newcastle', 'Sunderland', 'Middlesbrough', 'Durham'] },
      { code: 'EW-YH', name: 'Yorkshire & Humber', courtCentres: ['Leeds', 'Sheffield', 'Bradford', 'Hull', 'York'] },
      { code: 'EW-EA', name: 'East of England', courtCentres: ['Cambridge', 'Norwich', 'Ipswich', 'Luton', 'Chelmsford'] },
      { code: 'EW-WAL', name: 'Wales', courtCentres: ['Cardiff', 'Swansea', 'Newport', 'Wrexham', 'Merthyr Tydfil'] },
    ],
  },
  {
    code: 'SC',
    name: 'Scotland',
    flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
    legalSystem: 'Scots law — Sheriff Court / Court of Session',
    primaryLegislation: [
      'Children (Scotland) Act 1995',
      'Family Law (Scotland) Act 2006',
      'Matrimonial Homes (Family Protection) (Scotland) Act 1981',
      'Act of Sederunt (Sheriff Court Rules)',
    ],
    systemPromptKey: 'SC',
    regions: [
      { code: 'SC-EDI', name: 'Edinburgh / Lothian', courtCentres: ['Edinburgh Sheriff Court', 'Court of Session'] },
      { code: 'SC-GLA', name: 'Glasgow / Strathclyde', courtCentres: ['Glasgow Sheriff Court', 'Hamilton Sheriff Court'] },
      { code: 'SC-ABD', name: 'Aberdeen / North East', courtCentres: ['Aberdeen Sheriff Court', 'Inverness Sheriff Court'] },
      { code: 'SC-DUN', name: 'Dundee / Tayside', courtCentres: ['Dundee Sheriff Court', 'Perth Sheriff Court'] },
      { code: 'SC-BOR', name: 'Borders & South West', courtCentres: ['Dumfries Sheriff Court', 'Ayr Sheriff Court'] },
    ],
  },
  {
    code: 'NI',
    name: 'Northern Ireland',
    flag: '🇬🇧',
    legalSystem: 'Northern Ireland law — Family Division of the High Court',
    primaryLegislation: [
      'Children (Northern Ireland) Order 1995',
      'Family Homes and Domestic Violence (Northern Ireland) Order 1998',
      'Matrimonial Causes (Northern Ireland) Order 1978',
      'Family Proceedings Rules (Northern Ireland) 1996',
    ],
    systemPromptKey: 'NI',
    regions: [
      { code: 'NI-BEL', name: 'Belfast', courtCentres: ['Royal Courts of Justice Belfast', 'Belfast Family Proceedings Court'] },
      { code: 'NI-DER', name: 'Derry / Londonderry', courtCentres: ['Derry Courthouse'] },
      { code: 'NI-ARM', name: 'Armagh / Newry', courtCentres: ['Newry Courthouse', 'Armagh Courthouse'] },
      { code: 'NI-ANT', name: 'Antrim / Ballymena', courtCentres: ['Antrim Courthouse', 'Ballymena Courthouse'] },
    ],
  },
  {
    code: 'IE',
    name: 'Ireland',
    flag: '🇮🇪',
    legalSystem: 'Irish law — Circuit Court / High Court (Family)',
    primaryLegislation: [
      'Child Care Act 1991',
      'Family Law Act 1995',
      'Family Law (Divorce) Act 1996',
      'Domestic Violence Act 2018',
      'Children and Family Relationships Act 2015',
    ],
    systemPromptKey: 'IE',
    regions: [
      { code: 'IE-DUB', name: 'Dublin', courtCentres: ['Dublin Circuit Court', 'Four Courts'] },
      { code: 'IE-COR', name: 'Cork / Munster', courtCentres: ['Cork Circuit Court'] },
      { code: 'IE-GAL', name: 'Galway / Connacht', courtCentres: ['Galway Circuit Court'] },
      { code: 'IE-LIM', name: 'Limerick / Mid-West', courtCentres: ['Limerick Circuit Court'] },
      { code: 'IE-WAT', name: 'Waterford / South East', courtCentres: ['Waterford Circuit Court'] },
    ],
  },
  {
    code: 'AU',
    name: 'Australia',
    flag: '🇦🇺',
    legalSystem: 'Australian federal family law — Federal Circuit and Family Court',
    primaryLegislation: [
      'Family Law Act 1975 (Cth)',
      'Federal Circuit and Family Court of Australia Act 2021',
      'Family Law Rules 2021',
      'Child Support (Assessment) Act 1989',
    ],
    systemPromptKey: 'AU',
    regions: [
      { code: 'AU-NSW', name: 'New South Wales', courtCentres: ['Sydney', 'Parramatta', 'Newcastle', 'Wollongong'] },
      { code: 'AU-VIC', name: 'Victoria', courtCentres: ['Melbourne', 'Dandenong', 'Geelong'] },
      { code: 'AU-QLD', name: 'Queensland', courtCentres: ['Brisbane', 'Cairns', 'Townsville', 'Gold Coast'] },
      { code: 'AU-WA', name: 'Western Australia', courtCentres: ['Perth', 'Fremantle'] },
      { code: 'AU-SA', name: 'South Australia', courtCentres: ['Adelaide'] },
      { code: 'AU-TAS', name: 'Tasmania', courtCentres: ['Hobart', 'Launceston'] },
      { code: 'AU-ACT', name: 'Australian Capital Territory', courtCentres: ['Canberra'] },
      { code: 'AU-NT', name: 'Northern Territory', courtCentres: ['Darwin', 'Alice Springs'] },
    ],
  },
  {
    code: 'CA',
    name: 'Canada',
    flag: '🇨🇦',
    legalSystem: 'Canadian family law — provincial superior courts',
    primaryLegislation: [
      'Divorce Act (R.S.C. 1985)',
      'Divorce Act 2019 amendments',
      'Provincial family law statutes (vary by province)',
      'Federal Child Support Guidelines',
    ],
    systemPromptKey: 'CA',
    regions: [
      { code: 'CA-ON', name: 'Ontario', courtCentres: ['Toronto', 'Ottawa', 'Hamilton', 'London'] },
      { code: 'CA-BC', name: 'British Columbia', courtCentres: ['Vancouver', 'Victoria', 'Surrey'] },
      { code: 'CA-AB', name: 'Alberta', courtCentres: ['Calgary', 'Edmonton'] },
      { code: 'CA-QC', name: 'Quebec', courtCentres: ['Montreal', 'Quebec City'] },
      { code: 'CA-MB', name: 'Manitoba', courtCentres: ['Winnipeg'] },
      { code: 'CA-SK', name: 'Saskatchewan', courtCentres: ['Regina', 'Saskatoon'] },
      { code: 'CA-NS', name: 'Nova Scotia', courtCentres: ['Halifax'] },
      { code: 'CA-NB', name: 'New Brunswick', courtCentres: ['Fredericton', 'Moncton'] },
    ],
  },
];

// ─── Jurisdiction System Prompts ──────────────────────────────────────────────

export const JURISDICTION_SYSTEM_PROMPTS: Record<string, string> = {
  EW: `
═══════════════════════════════════════════════════════════════
JURISDICTION: ENGLAND & WALES
═══════════════════════════════════════════════════════════════
The user is operating under the jurisdiction of England & Wales.
- Primary court: Family Court (unified since 2014)
- Governing legislation: Children Act 1989, Matrimonial Causes Act 1973, Family Law Act 1996, Family Procedure Rules 2010, Divorce, Dissolution and Separation Act 2020
- CAFCASS operates in this jurisdiction
- No-fault divorce applies (Divorce, Dissolution and Separation Act 2020)
- All procedural references should be to FPR 2010 and relevant Practice Directions
- Court forms: C100, C1A, C7, C8, FL401, Form E, D8, etc.
- Legal aid: Available in limited circumstances (domestic abuse, child protection)
`,
  SC: `
═══════════════════════════════════════════════════════════════
JURISDICTION: SCOTLAND
═══════════════════════════════════════════════════════════════
The user is operating under the jurisdiction of Scotland. Scottish family law is DISTINCT from English law.
- Primary courts: Sheriff Court (most family matters), Court of Session (complex/high-value cases)
- Governing legislation: Children (Scotland) Act 1995, Family Law (Scotland) Act 2006, Matrimonial Homes (Family Protection) (Scotland) Act 1981
- Key differences from England & Wales:
  * "Parental responsibilities and rights" (PRR) — not "parental responsibility"
  * Contact orders and residence orders still used (not Child Arrangements Orders)
  * Children's Hearings System (not CAFCASS) for child protection
  * Different divorce procedure — Simplified Procedure available for uncontested divorces
  * No MIAM requirement — different pre-action protocols
  * Scots law of property differs significantly (no TOLATA equivalent)
- Procedural rules: Act of Sederunt (Sheriff Court Rules)
- SCRA (Scottish Children's Reporter Administration) — not CAFCASS
- All advice must reference Scottish legislation and Scottish court procedure
`,
  NI: `
═══════════════════════════════════════════════════════════════
JURISDICTION: NORTHERN IRELAND
═══════════════════════════════════════════════════════════════
The user is operating under the jurisdiction of Northern Ireland. Northern Ireland family law is DISTINCT from English law.
- Primary courts: Family Proceedings Court, County Court, Family Division of the High Court
- Governing legislation: Children (Northern Ireland) Order 1995, Family Homes and Domestic Violence (Northern Ireland) Order 1998, Matrimonial Causes (Northern Ireland) Order 1978
- Key differences from England & Wales:
  * Children (NI) Order 1995 mirrors but is NOT the same as Children Act 1989
  * Article 8 orders (not Section 8) — same types but different statutory basis
  * NIGALA (Northern Ireland Guardian ad Litem Agency) — not CAFCASS
  * Different court structure — no unified Family Court
  * Family Proceedings Rules (Northern Ireland) 1996
- All advice must reference Northern Ireland legislation and NI court procedure
`,
  IE: `
═══════════════════════════════════════════════════════════════
JURISDICTION: IRELAND (REPUBLIC)
═══════════════════════════════════════════════════════════════
The user is operating under the jurisdiction of the Republic of Ireland. Irish family law is a SEPARATE legal system.
- Primary courts: District Court (maintenance, domestic violence), Circuit Court (most family matters), High Court (complex cases)
- Governing legislation: Child Care Act 1991, Family Law Act 1995, Family Law (Divorce) Act 1996, Domestic Violence Act 2018, Children and Family Relationships Act 2015
- Key differences:
  * Tusla (Child and Family Agency) — not CAFCASS
  * Divorce only available since 1997 — 2-year separation requirement
  * Judicial separation available as alternative
  * Different maintenance and property law
  * Legal Aid Board (not Legal Aid Agency)
- All advice must reference Irish legislation and Irish court procedure
`,
  AU: `
═══════════════════════════════════════════════════════════════
JURISDICTION: AUSTRALIA
═══════════════════════════════════════════════════════════════
The user is operating under the jurisdiction of Australia. Australian family law is governed by federal legislation.
- Primary court: Federal Circuit and Family Court of Australia (FCFCOA) — merged 2021
- Governing legislation: Family Law Act 1975 (Cth), Federal Circuit and Family Court of Australia Act 2021, Family Law Rules 2021, Child Support (Assessment) Act 1989
- Key principles:
  * "Best interests of the child" is the paramount consideration (s.60CA)
  * Equal shared parental responsibility presumption (rebuttable)
  * Family Dispute Resolution (FDR) required before most parenting applications
  * Section 60I certificate required (equivalent to MIAM)
  * Child Support Agency (Services Australia) — not CMS
  * Family Violence provisions under Part VII Division 11
- All advice must reference Australian federal family law and FCFCOA procedure
`,
  CA: `
═══════════════════════════════════════════════════════════════
JURISDICTION: CANADA
═══════════════════════════════════════════════════════════════
The user is operating under the jurisdiction of Canada. Canadian family law is split between federal (divorce) and provincial (property, support) jurisdiction.
- Federal: Divorce Act (R.S.C. 1985, as amended 2019) — applies to married couples
- Provincial: Each province has its own family law statutes for unmarried couples, property, and procedure
- Key 2019 Divorce Act amendments:
  * "Decision-making responsibility" replaces "custody" *"Parenting time" replaces "access"
  * Best interests of the child — 16 factors listed
  * Family dispute resolution encouraged
- Child support: Federal Child Support Guidelines (Divorce Act) or provincial guidelines
- Spousal support: Spousal Support Advisory Guidelines (non-binding but widely used)
- All advice must reference both federal Divorce Act AND the user's provincial legislation
`,
};

// ─── Context Types ────────────────────────────────────────────────────────────

export interface JurisdictionState {
  countryCode: string;
  countryName: string;
  regionCode: string | null;
  regionName: string | null;
  courtCentre: string | null;
  country: JurisdictionCountry | null;
  region: JurisdictionRegion | null;
  systemPrompt: string;
  isLoaded: boolean;
}

interface JurisdictionContextValue extends JurisdictionState {
  setJurisdiction: (
    countryCode: string,
    regionCode?: string | null,
    courtCentre?: string | null
  ) => Promise<void>;
  saving: boolean;
}

const DEFAULT_JURISDICTION: JurisdictionState = {
  countryCode: 'EW',
  countryName: 'England & Wales',
  regionCode: null,
  regionName: null,
  courtCentre: null,
  country: JURISDICTIONS[0],
  region: null,
  systemPrompt: JURISDICTION_SYSTEM_PROMPTS['EW'],
  isLoaded: false,
};

const JurisdictionContext = createContext<JurisdictionContextValue>({
  ...DEFAULT_JURISDICTION,
  setJurisdiction: async () => {},
  saving: false,
});

export const useJurisdiction = () => useContext(JurisdictionContext);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function JurisdictionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<JurisdictionState>(DEFAULT_JURISDICTION);
  const [saving, setSaving] = useState(false);

  const buildState = useCallback(
    (countryCode: string, regionCode: string | null, courtCentre: string | null): JurisdictionState => {
      const country = JURISDICTIONS.find((c) => c.code === countryCode) || JURISDICTIONS[0];
      const region = regionCode ? country.regions.find((r) => r.code === regionCode) || null : null;
      return {
        countryCode: country.code,
        countryName: country.name,
        regionCode: region?.code || null,
        regionName: region?.name || null,
        courtCentre: courtCentre || null,
        country,
        region,
        systemPrompt: JURISDICTION_SYSTEM_PROMPTS[country.systemPromptKey] || JURISDICTION_SYSTEM_PROMPTS['EW'],
        isLoaded: true,
      };
    },
    []
  );

  // Load jurisdiction from Supabase on mount
  useEffect(() => {
    if (!user) {
      setState({ ...DEFAULT_JURISDICTION, isLoaded: true });
      return;
    }
    const load = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('user_jurisdictions')
          .select('country_code, country_name, region_code, region_name, court_centre')
          .eq('user_id', user.id)
          .maybeSingle();

        if (data) {
          setState(buildState(data.country_code, data.region_code, data.court_centre));
        } else {
          setState({ ...buildState('EW', null, null) });
        }
      } catch {
        setState({ ...buildState('EW', null, null) });
      }
    };
    load();
  }, [user, buildState]);

  const setJurisdiction = useCallback(
    async (countryCode: string, regionCode?: string | null, courtCentre?: string | null) => {
      const country = JURISDICTIONS.find((c) => c.code === countryCode) || JURISDICTIONS[0];
      const region = regionCode
        ? country.regions.find((r) => r.code === regionCode) || null
        : null;

      const newState = buildState(countryCode, regionCode || null, courtCentre || null);
      setState(newState);

      if (!user) return;
      setSaving(true);
      try {
        const supabase = createClient();
        await supabase.from('user_jurisdictions').upsert(
          {
            user_id: user.id,
            country_code: country.code,
            country_name: country.name,
            region_code: region?.code || null,
            region_name: region?.name || null,
            court_centre: courtCentre || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
      } catch {
        // non-critical — state already updated locally
      } finally {
        setSaving(false);
      }
    },
    [user, buildState]
  );

  return (
    <JurisdictionContext.Provider value={{ ...state, setJurisdiction, saving }}>
      {children}
    </JurisdictionContext.Provider>
  );
}
