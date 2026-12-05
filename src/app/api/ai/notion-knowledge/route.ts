import { NextRequest, NextResponse } from 'next/server';
import { fetchNotionLegalKnowledge } from '@/lib/ai/notionKnowledgeBase';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { query } = await request.json();

    if (!query || typeof query !== 'string') {
      return NextResponse.json({ knowledge: null });
    }

    const apiKey = process.env.NOTION_API_KEY;
    if (!apiKey) {
      // No Notion API key configured — return gracefully
      return NextResponse.json({ knowledge: null, configured: false });
    }

    const result = await fetchNotionLegalKnowledge(query);

    if (!result.hasContent) {
      return NextResponse.json({ knowledge: null, configured: true });
    }

    return NextResponse.json({
      knowledge: result.context,
      pageCount: result.pageCount,
      databaseCount: result.databaseCount,
      configured: true,
    });
  } catch (error) {
    console.error('Notion knowledge base error:', error);
    // Non-blocking — return null so the AI call still proceeds
    return NextResponse.json({ knowledge: null });
  }
}
