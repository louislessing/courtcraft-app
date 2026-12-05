import { completion } from '@rocketnew/llm-sdk';
import { NextRequest, NextResponse } from 'next/server';
import { UK_FAMILY_LAW_COMPLIANCE_LAYER_JUNE_2026 } from '@/lib/ai/familyCourtKnowledge';
import { resolvePerplexityKey, stripPII } from '@/lib/ai/liveLegalResearch';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { query, caseType, jurisdiction } = await request.json();

    if (!query || typeof query !== 'string') {
      return NextResponse.json({ error: 'Missing query' }, { status: 400 });
    }

    const apiKey = resolvePerplexityKey();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Perplexity API key not configured. Set PERPLEXITY_API_KEY or NEXT_PUBLIC_PERPLEXITY_API_KEY.' },
        { status: 500 }
      );
    }

    // ─── PII STRIP — MANDATORY before any Perplexity API call ────────────────
    // Perplexity AI does not have an executed Article 28 DPA with CourtCraft Advocate.
    // All PII must be removed before transmission. See compliance register at /compliance.
    const sanitisedQuery = stripPII(query);
    // ─────────────────────────────────────────────────────────────────────────

    const caseTypeContext = caseType
      ? `The user's case type is: ${caseType}. Focus research on this area of family law.`
      : '';

    // Build jurisdiction-aware search context
    const jurisdictionCode = jurisdiction?.countryCode || 'EW';
    const jurisdictionName = jurisdiction?.countryName || 'England & Wales';
    const regionName = jurisdiction?.regionName || null;

    // Map jurisdiction to Perplexity location settings
    const locationMap: Record<string, { country: string; region: string; timezone: string }> = {
      EW: { country: 'GB', region: 'England', timezone: 'Europe/London' },
      SC: { country: 'GB', region: 'Scotland', timezone: 'Europe/London' },
      NI: { country: 'GB', region: 'Northern Ireland', timezone: 'Europe/London' },
      IE: { country: 'IE', region: 'Ireland', timezone: 'Europe/Dublin' },
      AU: { country: 'AU', region: 'Australia', timezone: 'Australia/Sydney' },
      CA: { country: 'CA', region: 'Canada', timezone: 'America/Toronto' },
    };
    const location = locationMap[jurisdictionCode] || locationMap['EW'];

    const jurisdictionInstructions: Record<string, string> = {
      EW: `Focus exclusively on England & Wales family law. Cite UK statutes, English/Welsh case law, and FPR 2010 including all amendments up to June 2026 (justice.gov.uk). Key 2025–2026 updates: PD12J updated 5 January 2026 (holistic assessment of domestic abuse allegations; Scott Schedule REMOVED and replaced by Allegations Schedule; QLR Scheme; DASH risk indicator recommended; no contact without safety assessment per para.35; Fact-Finding Hearing consideration per para.17; PD3AA special measures); new PD27A from 2 March 2026 (e-bundles standard; 5 working days filing deadline — NOT 2 days); Rule 30.3 FPR from 2 March 2026 (permission stage for appeals from lay justices); PD36ZD from 24 November 2025 (digital service mandatory for legal representatives in pilot courts); PD36Z Pathfinder pilot expanded to Hampshire and IoW from 6 January 2026; NCDR costs consequences from April 2024; ES1 and ES2 mandatory at First Appointment in contested financial remedy cases from December 2025; Form A updated May 2026; Form D8 updated April 2026; C100 updated February 2026; FL401 updated June 2025. Domestic Abuse Act 2021: s.1 statutory definition (physical/sexual/violent/threatening/coercive/controlling/economic/emotional/psychological); s.3 children as victims; Part 3 DAPOs. Divorce Dissolution and Separation Act 2020: no-fault divorce; 20-week minimum to Conditional Order; 6-week minimum to Final Order.${regionName ? ` The user is in the ${regionName} region.` : ''}`,
      SC: `Focus exclusively on SCOTTISH family law. Cite Scottish statutes (Children (Scotland) Act 1995, Family Law (Scotland) Act 2006), Scottish case law, and Sheriff Court procedure. Do NOT cite English law unless directly comparing.${regionName ? ` The user is in ${regionName}.` : ''}`,
      NI: `Focus exclusively on NORTHERN IRELAND family law. Cite Northern Ireland Orders and statutes (Children (NI) Order 1995), NI case law, and NI court procedure. Do NOT cite English law unless directly comparing.${regionName ? ` The user is in ${regionName}.` : ''}`,
      IE: `Focus exclusively on REPUBLIC OF IRELAND family law. Cite Irish statutes (Child Care Act 1991, Family Law Act 1995, Family Law (Divorce) Act 1996, Domestic Violence Act 2018), Irish case law, and Irish court procedure.${regionName ? ` The user is in ${regionName}.` : ''}`,
      AU: `Focus exclusively on AUSTRALIAN family law. Cite the Family Law Act 1975 (Cth), Federal Circuit and Family Court of Australia Act 2021, and Australian case law. Note any relevant state/territory variations.${regionName ? ` The user is in ${regionName}.` : ''}`,
      CA: `Focus exclusively on CANADIAN family law. Cite the Divorce Act (R.S.C. 1985 as amended), Federal Child Support Guidelines, and relevant provincial legislation. Note provincial variations.${regionName ? ` The user is in ${regionName}.` : ''}`,
    };

    const jurisdictionInstruction = jurisdictionInstructions[jurisdictionCode] || jurisdictionInstructions['EW'];

    const researchPrompt = `You are a legal research specialist for ${jurisdictionName} family law. Your task is to find the most relevant and up-to-date legal information for a family court litigant in person in ${jurisdictionName}.

${jurisdictionInstruction}

${caseTypeContext}

${jurisdictionCode === 'EW' ? UK_FAMILY_LAW_COMPLIANCE_LAYER_JUNE_2026 : ''}

Research the following query and return ONLY factual, current legal information applicable in ${jurisdictionName}:
"${sanitisedQuery}"

Your response MUST include:
1. **Relevant Legislation** — cite the exact statute, section, and what it says (include any 2024–2026 amendments where applicable)
2. **Recent Case Law** — cite 2–3 relevant judgments with case names, years, and key holdings (prioritise cases from 2018–2026 where available)
3. **Current Legal Position** — a concise summary of the current law as it stands today in ${jurisdictionName}, including any recent changes
4. **Procedural Rules** — any relevant procedural rules or practice directions applicable in ${jurisdictionName}, including any 2025–2026 FPR amendments for England & Wales cases
5. **Relevant Court Forms** — identify the correct current form(s) for the matter in question (with update dates where known)

Keep the response factual, precise, and under 700 words. Do not give legal advice — only state what the law says. Always note if a recent 2025–2026 amendment is directly relevant to the query.

IMPORTANT DISCLOSURE: Legal research results represent reported legal principles only. The vast majority of family court decisions are never published on BAILII or any other public database. Unreported decisions may differ from published case law. Always verify citations independently before relying on them in court proceedings.`;

    const response = await completion({
      model: 'perplexity/sonar-pro',
      messages: [
        {
          role: 'system',
          content: `You are a legal research assistant specialising in ${jurisdictionName} family law. Provide accurate, up-to-date citations of statutes, case law, and procedural rules applicable in ${jurisdictionName}. Always cite sources precisely and ensure all references are jurisdiction-specific. For England & Wales, apply all FPR amendments up to June 2026 as published on justice.gov.uk. Always note when a 2025–2026 amendment is relevant to the query. The Scott Schedule was removed from PD12J effective 05/01/2026 — only the Allegations Schedule is used. The PD27A 2026 bundle deadline is 5 working days (not 2 days).`,
        },
        {
          role: 'user',
          content: researchPrompt,
        },
      ],
      stream: false,
      api_key: apiKey,
      parameters: {
        temperature: 0.1,
        max_tokens: 1200,
        web_search_options: {
          search_context_size: 'high',
          user_location: {
            type: 'approximate',
            approximate: {
              country: location.country,
              region: location.region,
              timezone: location.timezone,
            },
          },
        },
      },
    } as any);

    const content =
      (response as any)?.choices?.[0]?.message?.content ||
      (response as any)?.content ||
      '';

    if (!content) {
      return NextResponse.json({ research: null });
    }

    return NextResponse.json({ research: content });
  } catch (error) {
    console.error('Legal research error:', error);
    // Return null research rather than failing — the main AI call will still proceed
    return NextResponse.json({ research: null });
  }
}
