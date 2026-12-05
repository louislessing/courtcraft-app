/**
 * chatHistory.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Per-bot chat history persistence using localStorage.
 * Each bot has a unique key prefix so histories are clearly separated.
 *
 * Bot keys:
 *   cc_history_ai_agent          — CourtCraft AI Agent (main legal assistant)
 *   cc_history_navigation_expert — Navigation Expert Widget
 *   cc_history_live_chat         — Live Chat Widget
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type BotId = 'ai_agent' | 'navigation_expert' | 'live_chat';

export interface PersistedMessage {
  role: 'user' | 'assistant';
  content: string;
  /** ISO timestamp when the message was added */
  timestamp: string;
}

const KEY_PREFIX = 'cc_history_';
const SUMMARY_PREFIX = 'cc_history_summary_';
/** Verbatim turns kept in the browser. Older turns are folded into a summary. */
const MAX_MESSAGES = 200;
const SUMMARY_MAX_CHARS = 14_000;

/**
 * Replaces lone UTF-16 surrogates with U+FFFD. Written without regex lookbehind
 * (unsupported in older Safari, where a lookbehind literal crashes the whole bundle).
 */
export function stripLoneSurrogates(str: string): string {
  if (!str) return str;
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += str[i] + str[i + 1];
        i++;
      } else {
        out += '\uFFFD';
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      out += '\uFFFD';
    } else {
      out += str[i];
    }
  }
  return out;
}

function storageKey(botId: BotId): string {
  return `${KEY_PREFIX}${botId}`;
}

function summaryKey(botId: BotId): string {
  return `${SUMMARY_PREFIX}${botId}`;
}

export function capHistorySummary(text: string): string {
  const clean = text.replace(/\s+$/g, '').trim();
  if (clean.length <= SUMMARY_MAX_CHARS) return clean;
  return `…[earlier exchanges condensed]\n${clean.slice(clean.length - SUMMARY_MAX_CHARS)}`;
}

/** One line per turn, so older exchanges survive after the verbatim window moves on. */
export function digestMessages(
  messages: Array<{ role: string; content: string; timestamp?: string }>,
  perMessage = 500
): string {
  return messages
    .map((m) => {
      const who = m.role === 'assistant' ? 'Agent' : 'User';
      const when = m.timestamp ? m.timestamp.slice(0, 16).replace('T', ' ') : '';
      const body = (m.content || '').replace(/\s+/g, ' ').trim().slice(0, perMessage);
      if (!body) return '';
      return `${when ? `[${when}] ` : ''}${who}: ${body}`;
    })
    .filter(Boolean)
    .join('\n');
}

export function loadChatSummary(botId: BotId): string {
  try {
    return localStorage.getItem(summaryKey(botId)) || '';
  } catch {
    return '';
  }
}

export function saveChatSummary(botId: BotId, summary: string): void {
  try {
    const capped = capHistorySummary(summary);
    if (!capped) localStorage.removeItem(summaryKey(botId));
    else localStorage.setItem(summaryKey(botId), capped);
  } catch {
    // quota / private browsing
  }
}

/** Load persisted messages for a given bot. Returns [] if nothing stored or on error. */
export function loadChatHistory(botId: BotId): PersistedMessage[] {
  try {
    const raw = localStorage.getItem(storageKey(botId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as PersistedMessage[];
  } catch {
    return [];
  }
}

/** Save messages for a given bot. Turns past MAX_MESSAGES are folded into the summary. */
export function saveChatHistory(botId: BotId, messages: PersistedMessage[]): void {
  try {
    let kept = messages;
    if (messages.length > MAX_MESSAGES) {
      const dropped = messages.slice(0, messages.length - MAX_MESSAGES);
      const prev = loadChatSummary(botId);
      saveChatSummary(botId, [prev, digestMessages(dropped)].filter(Boolean).join('\n'));
      kept = messages.slice(-MAX_MESSAGES);
    }
    const trimmed = kept;
    // Sanitise lone Unicode surrogates before persisting to avoid corrupt localStorage entries
    const safe = trimmed.map(m => ({
      ...m,
      content: stripLoneSurrogates(m.content),
    }));
    localStorage.setItem(storageKey(botId), JSON.stringify(safe));
  } catch {
    // localStorage may be unavailable (private browsing, quota exceeded) — fail silently
  }
}

/** Append a single message to the persisted history for a bot. */
export function appendChatMessage(botId: BotId, role: 'user' | 'assistant', content: string): void {
  const existing = loadChatHistory(botId);
  existing.push({ role, content, timestamp: new Date().toISOString() });
  saveChatHistory(botId, existing);
}

/** Clear all persisted history for a given bot. */
export function clearChatHistory(botId: BotId): void {
  try {
    localStorage.removeItem(storageKey(botId));
    localStorage.removeItem(summaryKey(botId));
  } catch {
    // silent
  }
}

/** Returns a human-readable label for each bot (used in UI). */
export function getBotLabel(botId: BotId): string {
  switch (botId) {
    case 'ai_agent':
      return '⚖️ CourtCraft AI Agent';
    case 'navigation_expert':
      return '🧭 Navigation Expert';
    case 'live_chat':
      return '💬 Live Chat Assistant';
  }
}
