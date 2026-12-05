'use server';

import { NextRequest, NextResponse } from 'next/server';

const NOTION_API_KEY = process.env.NOTION_API_KEY;
const NOTION_BLOG_DATABASE_ID = process.env.NOTION_BLOG_DATABASE_ID;
const NOTION_VERSION = '2022-06-28';

export async function GET(req: NextRequest) {
  if (!NOTION_API_KEY || NOTION_API_KEY === 'your-notion-integration-secret-here') {
    return NextResponse.json({ error: 'Notion API key not configured.' }, { status: 503 });
  }
  if (!NOTION_BLOG_DATABASE_ID || NOTION_BLOG_DATABASE_ID === 'your-notion-blog-database-id-here') {
    return NextResponse.json({ error: 'Notion Blog Database ID not configured.' }, { status: 503 });
  }

  try {
    const res = await fetch(
      `https://api.notion.com/v1/databases/${NOTION_BLOG_DATABASE_ID}/query`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${NOTION_API_KEY}`,
          'Notion-Version': NOTION_VERSION,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sorts: [{ timestamp: 'created_time', direction: 'descending' }],
          page_size: 50,
        }),
        next: { revalidate: 300 },
      }
    );

    if (!res.ok) {
      const err = await res.json();
      return NextResponse.json({ error: err.message || 'Notion API error' }, { status: res.status });
    }

    const data = await res.json();

    const articles = data.results
      .map((page: NotionPage) => {
        const props = page.properties;
        return {
          id: page.id,
          title: extractTitle(props),
          excerpt: extractRichText(props['Excerpt'] || props['Summary'] || props['Description']),
          category: extractSelect(props['Category'] || props['Tag'] || props['Tags']),
          author: extractRichText(props['Author']),
          publishedDate: extractDate(props['Published'] || props['Date'] || props['Created']),
          coverImage: extractCoverImage(page),
          slug: page.id.replace(/-/g, ''),
          status: extractSelect(props['Status']),
          readTime: extractRichText(props['Read Time'] || props['ReadTime']),
          url: `/blog/${page.id}`,
        };
      })
      .filter((a: Article) => a.status !== 'Draft' && a.title);

    return NextResponse.json({ articles, total: articles.length });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ── helpers ──────────────────────────────────────────────────────────────────

interface NotionRichText { plain_text: string }
interface NotionPage {
  id: string;
  cover?: { type: string; external?: { url: string }; file?: { url: string } };
  properties: Record<string, NotionProperty>;
}
interface NotionProperty {
  type: string;
  title?: NotionRichText[];
  rich_text?: NotionRichText[];
  select?: { name: string } | null;
  multi_select?: { name: string }[];
  date?: { start: string } | null;
}
interface Article { status: string; title: string }

function extractTitle(props: Record<string, NotionProperty>): string {
  const titleProp = Object.values(props).find((p) => p.type === 'title');
  return titleProp?.title?.map((t) => t.plain_text).join('') || '';
}

function extractRichText(prop?: NotionProperty): string {
  if (!prop) return '';
  return prop.rich_text?.map((t) => t.plain_text).join('') || '';
}

function extractSelect(prop?: NotionProperty): string {
  if (!prop) return '';
  if (prop.type === 'select') return prop.select?.name || '';
  if (prop.type === 'multi_select') return prop.multi_select?.[0]?.name || '';
  return '';
}

function extractDate(prop?: NotionProperty): string {
  if (!prop) return '';
  return prop.date?.start || '';
}

function extractCoverImage(page: NotionPage): string {
  if (!page.cover) return '';
  if (page.cover.type === 'external') return page.cover.external?.url || '';
  if (page.cover.type === 'file') return page.cover.file?.url || '';
  return '';
}
