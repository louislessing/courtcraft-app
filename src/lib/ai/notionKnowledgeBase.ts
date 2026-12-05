/**
 * CourtCraft Advocate™ — Notion Legal Knowledge Base
 * Fetches pages, databases, and structured content from Notion
 * to inject as legal knowledge base context into the AI agent.
 * Server-side only.
 */

if (typeof window !== 'undefined') {
  throw new Error('[CourtCraft] Notion knowledge base must only be accessed server-side.');
}

const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

function getNotionHeaders(): Record<string, string> {
  const apiKey = process.env.NOTION_API_KEY;
  if (!apiKey) return {};
  return {
    Authorization: `Bearer ${apiKey}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
  };
}

/**
 * Extract plain text from a Notion rich_text array.
 */
function extractRichText(richText: any[]): string {
  if (!Array.isArray(richText)) return '';
  return richText.map((t: any) => t?.plain_text || t?.text?.content || '').join('');
}

/**
 * Extract plain text from a single Notion block.
 */
function extractBlockText(block: any): string {
  const type = block?.type;
  if (!type) return '';
  const blockData = block[type];
  if (!blockData) return '';

  const richText = blockData?.rich_text || blockData?.text || [];
  let text = extractRichText(richText);

  const prefix: Record<string, string> = {
    heading_1: '# ',
    heading_2: '## ',
    heading_3: '### ',
    bulleted_list_item: '• ',
    numbered_list_item: '- ',
    to_do: blockData?.checked ? '☑ ' : '☐ ',
    toggle: '▶ ',
    quote: '> ',
    callout: '📌 ',
    code: '```\n',
  };

  const suffix: Record<string, string> = {
    code: '\n```',
  };

  if (!text && type !== 'divider') return '';
  if (type === 'divider') return '---';

  return `${prefix[type] || ''}${text}${suffix[type] || ''}`;
}

/**
 * Fetch all block children for a page/block (one level deep).
 */
async function fetchBlockChildren(blockId: string): Promise<any[]> {
  const headers = getNotionHeaders();
  if (!headers.Authorization) return [];

  const blocks: any[] = [];
  let cursor: string | undefined;

  try {
    do {
      const url = new URL(`${NOTION_API_BASE}/blocks/${blockId}/children`);
      url.searchParams.set('page_size', '100');
      if (cursor) url.searchParams.set('start_cursor', cursor);

      const res = await fetch(url.toString(), { headers, next: { revalidate: 300 } });
      if (!res.ok) break;

      const data = await res.json();
      blocks.push(...(data.results || []));
      cursor = data.has_more ? data.next_cursor : undefined;
    } while (cursor);
  } catch {
    // Silently fail — knowledge base is supplementary
  }

  return blocks;
}

/**
 * Convert a page's blocks into a readable text string.
 */
async function pageToText(pageId: string, maxBlocks = 150): Promise<string> {
  const blocks = await fetchBlockChildren(pageId);
  const lines: string[] = [];

  for (const block of blocks.slice(0, maxBlocks)) {
    let text = extractBlockText(block);
    if (text) lines.push(text);
  }

  return lines.join('\n');
}

/**
 * Get the title of a Notion page or database object.
 */
function getObjectTitle(obj: any): string {
  // Page title from properties
  const titleProp = obj?.properties?.title || obj?.properties?.Name;
  if (titleProp?.title) return extractRichText(titleProp.title);

  // Database title
  if (Array.isArray(obj?.title)) return extractRichText(obj.title);

  return obj?.id || 'Untitled';
}

/**
 * Search Notion workspace for family law relevant pages and databases.
 */
async function searchNotionWorkspace(query: string): Promise<any[]> {
  const headers = getNotionHeaders();
  if (!headers.Authorization) return [];

  try {
    const res = await fetch(`${NOTION_API_BASE}/search`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        query,
        sort: { direction: 'descending', timestamp: 'last_edited_time' },
        page_size: 10,
      }),
      next: { revalidate: 300 },
    });

    if (!res.ok) return [];
    const data = await res.json();
    return data.results || [];
  } catch {
    return [];
  }
}

/**
 * Query a Notion database for all entries.
 */
async function queryDatabase(databaseId: string): Promise<any[]> {
  const headers = getNotionHeaders();
  if (!headers.Authorization) return [];

  const results: any[] = [];
  let cursor: string | undefined;

  try {
    do {
      const body: any = { page_size: 50 };
      if (cursor) body.start_cursor = cursor;

      const res = await fetch(`${NOTION_API_BASE}/databases/${databaseId}/query`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        next: { revalidate: 300 },
      });

      if (!res.ok) break;
      const data = await res.json();
      results.push(...(data.results || []));
      cursor = data.has_more ? data.next_cursor : undefined;
    } while (cursor && results.length < 100);
  } catch {
    // Silently fail
  }

  return results;
}

/**
 * Extract structured text from a database entry's properties.
 */
function extractDatabaseEntryText(entry: any): string {
  const props = entry?.properties || {};
  const lines: string[] = [];

  for (const [key, value] of Object.entries(props)) {
    const prop = value as any;
    let text = '';

    switch (prop?.type) {
      case 'title':
        text = extractRichText(prop.title);
        break;
      case 'rich_text':
        text = extractRichText(prop.rich_text);
        break;
      case 'select':
        text = prop.select?.name || '';
        break;
      case 'multi_select':
        text = (prop.multi_select || []).map((s: any) => s.name).join(', ');
        break;
      case 'date':
        text = prop.date?.start || '';
        break;
      case 'url':
        text = prop.url || '';
        break;
      case 'email':
        text = prop.email || '';
        break;
      case 'phone_number':
        text = prop.phone_number || '';
        break;
      case 'number':
        text = prop.number != null ? String(prop.number) : '';
        break;
      case 'checkbox':
        text = prop.checkbox ? 'Yes' : 'No';
        break;
      default:
        break;
    }

    if (text) lines.push(`${key}: ${text}`);
  }

  return lines.join(' | ');
}

export interface NotionKnowledgeBaseResult {
  hasContent: boolean;
  context: string;
  pageCount: number;
  databaseCount: number;
}

/**
 * Main function: fetch all relevant Notion content for a given user query.
 * Returns a formatted context string ready for injection into the AI system prompt.
 */
export async function fetchNotionLegalKnowledge(
  userQuery: string
): Promise<NotionKnowledgeBaseResult> {
  const apiKey = process.env.NOTION_API_KEY;
  if (!apiKey) {
    return { hasContent: false, context: '', pageCount: 0, databaseCount: 0 };
  }

  const sections: string[] = [];
  let pageCount = 0;
  let databaseCount = 0;

  try {
    // Search for relevant pages and databases
    const [queryResults, generalResults] = await Promise.all([
      searchNotionWorkspace(userQuery),
      searchNotionWorkspace('family law'),
    ]);

    // Deduplicate by ID
    const seen = new Set<string>();
    const allResults: any[] = [];
    for (const item of [...queryResults, ...generalResults]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        allResults.push(item);
      }
    }

    if (allResults.length === 0) {
      return { hasContent: false, context: '', pageCount: 0, databaseCount: 0 };
    }

    const pageSections: string[] = [];
    const dbSections: string[] = [];

    // Process pages (up to 5)
    const pages = allResults.filter((r) => r.object === 'page').slice(0, 5);
    // Process databases (up to 3)
    const databases = allResults.filter((r) => r.object === 'database').slice(0, 3);

    // Fetch page content in parallel
    const pageContents = await Promise.all(
      pages.map(async (page) => {
        const title = getObjectTitle(page);
        const content = await pageToText(page.id, 100);
        return { title, content };
      })
    );

    for (const { title, content } of pageContents) {
      if (content.trim()) {
        pageSections.push(`### ${title}\n${content}`);
        pageCount++;
      }
    }

    // Fetch database entries in parallel
    const dbContents = await Promise.all(
      databases.map(async (db) => {
        const title = getObjectTitle(db);
        const entries = await queryDatabase(db.id);
        return { title, entries };
      })
    );

    for (const { title, entries } of dbContents) {
      if (entries.length > 0) {
        const rows = entries
          .slice(0, 30)
          .map((e) => extractDatabaseEntryText(e))
          .filter(Boolean);
        if (rows.length > 0) {
          dbSections.push(`### Database: ${title}\n${rows.join('\n')}`);
          databaseCount++;
        }
      }
    }

    if (pageSections.length > 0) {
      sections.push('## Notion Legal Knowledge Base — Pages\n' + pageSections.join('\n\n'));
    }

    if (dbSections.length > 0) {
      sections.push('## Notion Legal Knowledge Base — Databases\n' + dbSections.join('\n\n'));
    }
  } catch {
    return { hasContent: false, context: '', pageCount: 0, databaseCount: 0 };
  }

  if (sections.length === 0) {
    return { hasContent: false, context: '', pageCount: 0, databaseCount: 0 };
  }

  const context = `
═══════════════════════════════════════════════════════════════
NOTION LEGAL KNOWLEDGE BASE — LIVE CONTENT
═══════════════════════════════════════════════════════════════
The following content has been retrieved from the connected Notion workspace.
Use this as supplementary legal reference material when formulating your response.
Cross-reference this content with your trained knowledge and the user's case data.

${sections.join('\n\n')}

═══════════════════════════════════════════════════════════════
END OF NOTION KNOWLEDGE BASE CONTENT
═══════════════════════════════════════════════════════════════
`.trim();

  return { hasContent: true, context, pageCount, databaseCount };
}
