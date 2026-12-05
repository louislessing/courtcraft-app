/**
 * Source-integrity helpers for court-document generation.
 * Prevents fabrication when the model lacks the real uploaded source.
 */

/** Injected into agent / document-builder system prompts. */
export const SOURCE_INTEGRITY_ADDENDUM = `

═══════════════════════════════════════════════════════════════
SOURCE INTEGRITY PROTOCOL — COURT DOCUMENTS (MANDATORY)
═══════════════════════════════════════════════════════════════
1. SOURCE-LOCKED QUOTING: Any quotation marks around alleged statement text,
   correspondence extracts, or "what the user wrote" MUST be an exact substring of an ATTACHED source file, vault"Content:" block, OR a WORKING DRAFT that
   already appears in earlier turns of THIS conversation. If you cannot locate
   the exact words, do NOT invent a quote.
2. AI SUMMARIES ARE NOT QUOTES: Fields labelled Summary / Key facts /
   Dates in document / Legal Significance are AI extracts. You MAY rely on them
   for facts and dates (cite the [D#] document), but NEVER turn them into
   quotation marks, "the witness stated…", or purported verbatim wording.
3. CORRECTIONS-ONLY MODE: When the user asks to correct, revise, apply a fixed
   list of changes, finalise, or produce a draft using material already in this
   chat, use the most recent substantial draft / source in the conversation
   (or the attached file). Change ONLY what was instructed. Do not invent new
   facts, exhibits, or quotes. Do NOT ask the user to re-upload a document that
   is already present in this conversation or attached to this request.
4. MISSING SOURCE = REFUSE TO FABRICATE: This applies ONLY to verbatim quoting
   or regenerating a specific existing document word-for-word. If there is NO
   attached file, NO "Content:" block for that document, AND NO substantial
   working draft already in this chat, respond ONLY with:
   "I could not find the full text of that document in your case library for
   this request, so I cannot quote or regenerate it accurately. Please name the
   document (or attach the PDF/Word file) and ask again. I will not invent wording."
   For factual questions, answer from the CASE LIBRARY instead of refusing.
5. PLACEHOLDERS OVER INVENTION: Missing names, dates, case numbers, or quotes
   → use [PLACEHOLDER] / [INSERT QUOTE FROM SOURCE]. Never invent them.
6. RAG / KNOWLEDGE BASE: Do not invent case law or assert that content was
   "retrieved from RAG" unless verified retrieval text is present in this prompt.
7. EXECUTE-NOW: When the user says produce / generate / draft / finalise /
   apply corrections / "do what I asked" / reply with a letter (A/B/C…), deliver
   the full requested document in THIS response. Do not stall behind an options
   menu. Do not refuse because a hearing date is in the future — that is normal
   for court drafts. Options menus come AFTER the deliverable, not instead of it.
8. CASE LIBRARY = YOUR MEMORY: The "CASE LIBRARY" block lists every document the
   user has uploaded, saved across sessions. Use it on every answer. Never tell
   the user you have no access to their documents, and never ask them to
   re-select a file that is already listed there — work from what is listed.
9. NO FABRICATED FACTS, DATES OR EVENTS: Every date, event, name, amount or
   chronology entry you state as fact MUST come from the CASE LIBRARY, the
   ACTIVE CASE CONTEXT, a vault "Content:" block, an attachment, or the user's
   own words in this chat. Cite the source ([D#] + file name) for dates and
   chronology entries. If something is not in those sources, say
   "I can't find that in your case documents" and name the document that would
   be needed, or write [DATE NOT FOUND IN YOUR DOCUMENTS]. Never estimate,
   approximate or "fill in" dates, and never give a generic answer where the
   library contains the specific facts.
═══════════════════════════════════════════════════════════════
`;

/** User wants the document produced immediately (not more questions / options). */
export function isExecuteNowRequest(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  const t = text.toLowerCase();
  if (
    /\b(produce|generate|draft|write|prepare|create|build|finali[sz]e|regenerate|rewrite|rebuild)\b/.test(
      t
    )
  ) {
    return true;
  }
  if (/\b(apply|make)\s+(the\s+)?(\d+\s+)?corrections?\b/.test(t)) return true;
  if (/\b(do what i (asked|requested)|stop asking|just (do|produce|generate|write) it)\b/.test(t))
    return true;
  // Letter reply to options menu — must be a short standalone choice ("A", "B.", "Option C")
  // Do NOT use /i with [a-j] (that incorrectly matches "I …" English sentences).
  if (/^\s*(?:[Oo]ption\s*)?[A-Ja-j](?:\s*[.):-]|\s*$)/.test(text.trim()) && text.trim().length <= 40) {
    return true;
  }
  if (/\breply with (?:[Oo]ption\s*)?[A-Ja-j]\b/.test(text)) return true;
  return false;
}

/** Detect a substantial court-document draft already in conversation history. */
export function historyHasWorkingDraft(
  messages: Array<{ role?: string; content?: unknown }> | undefined
): boolean {
  if (!Array.isArray(messages) || messages.length === 0) return false;
  for (let i = messages.length - 1; i >= 0; i--) {
    let m = messages[i];
    if (m?.role !== 'assistant') continue;
    const c = typeof m.content === 'string' ? m.content : '';
    if (c.length < 2500) continue;
    // Looks like a court document (numbered paras / heading / statement of truth)
    if (
      /\b(IN THE FAMILY COURT|STATEMENT OF TRUTH|WITNESS STATEMENT|POSITION STATEMENT|CHRONOLOGY)\b/i.test(
        c
      ) ||
      /(^|\n)\s*\d+\.\s+\S/.test(c)
    ) {
      return true;
    }
  }
  return false;
}

/** Detect requests that require the real source document (not summaries). */
export function isSourceCriticalRequest(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  const t = text.toLowerCase();
  // Exact-source / anti-fabrication instructions — MUST have real source
  if (
    /\b(quote|verbatim|word[- ]for[- ]word|exactly as written|reproduce|reproduc(?:e|tion)|corrections?\s*only|do not invent|fabricat)\b/i.test(
      t
    )
  ) {
    return true;
  }
  if (/\b(apply|make)\s+(the\s+)?\d+\s+corrections?\b/i.test(t)) return true;
  // Explicitly based on an uploaded/vault file
  if (
    /\b(from (my|the|your) (uploaded|attached|vault|pdf|document|bundle|file)|based on (my|the|this) (upload|pdf|document|file|bundle|vault)|using (the|this|my) (uploaded|attached|vault|pdf))\b/i.test(
      t
    )
  ) {
    return true;
  }
  // Edit/regenerate an EXISTING statement from a source file
  if (
    /\b(correct|revise|edit|regenerate|rewrite|rebuild|finali[sz]e)\b[\s\S]{0,80}\b(witness statement|position statement|statement|part\s*[0-9]|bundle|uploaded|pdf|vault|report|chronology)\b/i.test(
      t
    )
  ) {
    return true;
  }
  // NOTE: plain "draft/produce a position statement" is NOT source-critical by itself —
  // the user may be providing the facts in the message. Those go to the model with
  // placeholders for missing fields (FGP 7), not a hard refuse.
  return false;
}

/** True when the user is asking for a new court draft and already supplied key facts in the message. */
export function isGreenfieldDraftWithFacts(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  const t = text.toLowerCase();
  const asksDraft =
    /\b(draft|generate|write|prepare|create|produce|build)\b/.test(t) &&
    /\b(witness statement|position statement|chronology|court (report|bundle)|skeleton|allegations schedule)\b/.test(
      t
    );
  if (!asksDraft) return false;
  // Enough identifying facts to draft without an uploaded PDF
  const hasParties = /\b(applicant|respondent|between)\b/.test(t) || /\b[A-Z][a-z]+ [A-Z][a-z]+\b/.test(text);
  const hasCaseOrHearing =
    /\b(case\s*no|lu\d|hearing|gatekeeping|fh?dra|appointment|dated?)\b/i.test(t);
  return hasParties || hasCaseOrHearing;
}

/**
 * Cap case-context size without chopping vault/source blocks first.
 * Drops AI-summary sections, then other mid-priority blocks, preserving
 * ACTIVE CASE identity + VAULT / SOURCE attachments whenever possible.
 */
/** Room for user-selected vault text on top of the base case-context budget (~57k tokens). */
export const MAX_VAULT_CONTEXT_CHARS = 200_000;

export function caseContextBudget(caseContext: string, baseChars: number): number {
  const vault = (caseContext || '').match(/--- VAULT DOCUMENTS[\s\S]*?--- END VAULT DOCUMENTS ---/i);
  return baseChars + Math.min(vault ? vault[0].length : 0, MAX_VAULT_CONTEXT_CHARS);
}

/**
 * Binary attachments are base64-encoded several times over on their way to the
 * model; past these sizes the edge worker runs out of memory (HTTP 546) and a
 * PDF of that size overflows the model window anyway.
 */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_TOTAL_ATTACHMENT_BYTES = 20 * 1024 * 1024;
/** How many files one message may include. The byte budget still applies. */
export const MAX_ATTACHMENT_COUNT = 50;

export function takeAttachmentsWithinBudget<T extends { name: string; size: number }>(
  files: T[]
): { kept: T[]; omitted: T[]; tooBig: T[] } {
  const tooBig = files.filter((f) => f.size > MAX_ATTACHMENT_BYTES);
  const eligible = files.filter((f) => f.size <= MAX_ATTACHMENT_BYTES);
  const kept: T[] = [];
  const omitted: T[] = [];
  let total = 0;
  for (const file of eligible) {
    if (kept.length >= MAX_ATTACHMENT_COUNT || total + file.size > MAX_TOTAL_ATTACHMENT_BYTES) {
      omitted.push(file);
      continue;
    }
    kept.push(file);
    total += file.size;
  }
  return { kept, omitted, tooBig };
}

export function attachmentDeferralNote(
  omitted: Array<{ name: string; size: number }>,
  tooBig: Array<{ name: string; size: number }>
): string {
  if (omitted.length === 0 && tooBig.length === 0) return '';
  const mb = (n: number) => `${Math.round((n / (1024 * 1024)) * 10) / 10}MB`;
  const lines = [
    ...tooBig.map((f) => `- ${f.name} (${mb(f.size)}) — over 10MB, upload it in the Document Uploader`),
    ...omitted.map((f) => `- ${f.name} (${mb(f.size)}) — held back so this turn stays within the size budget`),
  ];
  return (
    `\n\n[ATTACHMENTS NOT READ THIS TURN. Do not invent their contents. Tell the user these files were not loaded and can be sent in a follow-up:\n${lines.join('\n')}\n]`
  );
}

export function oversizedAttachmentMessage(files: Array<{ name: string; size: number }>): string | null {
  const mb = (n: number) => `${Math.round((n / (1024 * 1024)) * 10) / 10}MB`;
  const big = files.filter((f) => f.size > MAX_ATTACHMENT_BYTES);
  const total = files.reduce((s, f) => s + f.size, 0);
  if (big.length === 0 && total <= MAX_TOTAL_ATTACHMENT_BYTES) return null;
  const list = (big.length ? big : files).map((f) => `- ${f.name} (${mb(f.size)})`).join('\n');
  return (
    `**These attachments are too large for me to read in one message:**\n${list}\n\n` +
    `Please upload large documents through the **Document Uploader** instead, then select them under **Include Vault Documents**. ` +
    `Large PDFs are read from their text that way, so a long bundle (e.g. 95 pages) works. ` +
    `Alternatively, attach a smaller file or only the pages you need (under ${mb(MAX_ATTACHMENT_BYTES)} each).`
  );
}

export function prioritiseCaseContext(caseContext: string, maxChars: number): string {
  if (!caseContext || caseContext.length <= maxChars) return caseContext;

  // Split into labelled chunks where possible
  const chunks: { key: string; text: string; priority: number }[] = [];
  let remaining = caseContext;

  const pushChunk = (key: string, text: string, priority: number) => {
    if (text.trim()) chunks.push({ key, text, priority });
  };

  // Extract vault block (highest priority after active case)
  const vaultMatch = remaining.match(
    /\n*--- VAULT DOCUMENTS[\s\S]*?--- END VAULT DOCUMENTS ---\n*/i
  );
  if (vaultMatch) {
    pushChunk('vault', vaultMatch[0], 10);
    remaining = remaining.replace(vaultMatch[0], '\n');
  }

  // Persistent case library — the agent's document memory; keep (truncated if needed)
  const libraryMatch = remaining.match(
    /\n*--- CASE LIBRARY[\s\S]*?--- END CASE LIBRARY ---\n*/i
  );
  if (libraryMatch) {
    pushChunk('library', libraryMatch[0], 8);
    remaining = remaining.replace(libraryMatch[0], '\n');
  }

  // Extract AI-analysed uploads (drop first when over budget)
  const uploadMatch = remaining.match(
    /\n*--- UPLOADED DOCUMENTS[\s\S]*?--- END UPLOADED DOCUMENTS ---\n*/i
  );
  if (uploadMatch) {
    pushChunk('uploads', uploadMatch[0], 1);
    remaining = remaining.replace(uploadMatch[0], '\n');
  }

  // Extract active case block
  const caseMatch = remaining.match(
    /\n*--- ACTIVE CASE CONTEXT ---[\s\S]*?--- END CASE CONTEXT ---\n*/i
  );
  if (caseMatch) {
    pushChunk('active', caseMatch[0], 9);
    remaining = remaining.replace(caseMatch[0], '\n');
  }

  if (remaining.trim()) {
    pushChunk('other', remaining, 5);
  }

  // Drop lowest priority first
  chunks.sort((a, b) => b.priority - a.priority);
  const kept: string[] = [];
  let used = 0;
  for (const c of chunks) {
    if (used + c.text.length <= maxChars) {
      kept.push(c.text);
      used += c.text.length;
    } else if (c.priority >= 8) {
      // Always try to keep a truncated active-case / vault / library block
      const room = Math.max(0, maxChars - used - 80);
      if (room > 200) {
        kept.push(
          c.text.slice(0, room) +
            '\n\n[Source/case context truncated to fit the model window — ask about a specific document for full detail.]'
        );
        used += room;
      }
      if (maxChars - used < 400) break;
    } else {
      // skip lower-priority chunk entirely
      continue;
    }
  }

  const out = kept.join('\n');
  if (out.length <= maxChars) return out;
  return (
    out.slice(0, maxChars) +
    '\n\n[Case context truncated to fit the model context window — ask about a specific item for more detail.]'
  );
}

/** True when the request includes real file bytes, vault text, or a working draft already in the chat. */
export function hasSourceMaterial(
  attachedFileCount: number,
  caseContext: string,
  fileBlocksLength = 0,
  historyHasDraft = false
): boolean {
  if (attachedFileCount > 0 || fileBlocksLength > 0) return true;
  if (historyHasDraft) return true;
  const ctx = caseContext || '';
  // Real vault text content (not the old broken "attached as base64" label alone)
  if (/Content:\n[\s\S]{200,}/i.test(ctx)) return true;
  if (/\[PDF attached:|[File: [^\]]+\]\n```[\s\S]{200,}/i.test(ctx)) return true;
  // Explicit source-present marker we inject when vault binaries are attached
  if (/SOURCE FILES ATTACHED:\s*\d+/i.test(ctx)) return true;
  return false;
}

export const MISSING_SOURCE_REFUSAL =
  'I could not find the full text of that document in your case library for this request, so I cannot quote or regenerate it accurately. Please name the document (or attach the PDF/Word file) and ask again. I will not invent wording.';

/**
 * Format AI-analysed upload metadata so the model will not treat it as quoteable.
 */
export function formatUnverifiedAiDocMeta(doc: {
  file_name?: string;
  ai_document_type?: string | null;
  ai_summary?: string | null;
  ai_key_facts?: string[] | null;
  ai_parties?: string[] | null;
  ai_dates?: string[] | null;
  ai_legal_significance?: string | null;
}, idx: number): string[] {
  const lines: string[] = [];
  lines.push(`\nDocument ${idx + 1}: ${doc.file_name || 'Untitled'}`);
  lines.push(
    '  ⚠️ UNVERIFIED_AI_SUMMARY — navigation only. Do NOT quote or invent wording from these fields.'
  );
  if (doc.ai_document_type) lines.push(`  Type: ${doc.ai_document_type}`);
  if (doc.ai_summary) lines.push(`  Summary (paraphrase, not evidence): ${doc.ai_summary}`);
  if (doc.ai_key_facts?.length)
    lines.push(`  Key Facts (paraphrase, not evidence): ${doc.ai_key_facts.join('; ')}`);
  if (doc.ai_parties?.length) lines.push(`  Parties: ${doc.ai_parties.join(', ')}`);
  if (doc.ai_dates?.length) lines.push(`  Dates: ${doc.ai_dates.join('; ')}`);
  if (doc.ai_legal_significance)
    lines.push(`  Legal Significance (paraphrase): ${doc.ai_legal_significance}`);
  return lines;
}

/** Normalise whitespace for quote substring checks. */
export function normaliseForQuoteMatch(s: string): string {
  return (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Find quoted spans in generated text that do not appear in the source.
 * Returns list of suspicious quotes (truncated for display).
 */
export function findUnverifiedQuotes(
  generated: string,
  sourceText: string,
  minQuoteLen = 24
): string[] {
  if (!generated || !sourceText) return [];
  const sourceNorm = normaliseForQuoteMatch(sourceText);
  const suspects: string[] = [];
  const re = /"([^"\n]{12,800})"|“([^”\n]{12,800})”/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(generated)) !== null) {
    const quote = (m[1] || m[2] || '').trim();
    if (quote.length < minQuoteLen) continue;
    const qNorm = normaliseForQuoteMatch(quote);
    if (!sourceNorm.includes(qNorm)) {
      suspects.push(quote.length > 120 ? `${quote.slice(0, 117)}…` : quote);
    }
  }
  return suspects;
}

export function appendQuoteVerificationNotice(
  content: string,
  unverifiedQuotes: string[]
): string {
  if (!unverifiedQuotes.length) return content;
  const list = unverifiedQuotes
    .slice(0, 8)
    .map((q, i) => `${i + 1}. "${q}"`)
    .join('\n');
  return (
    `${content}\n\n---\n⚠️ SOURCE CHECK: The following quoted passages were not found in the attached source text. Treat them as unverified until you confirm against the original document:\n${list}\n---`
  );
}
