'use server';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const supabase = await createClient();

    const { data: article, error } = await supabase
      .from('blog_articles')
      .select('*')
      .eq('id', id)
      .eq('status', 'published')
      .single();

    if (error || !article) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    // Build simple HTML from content field if it exists
    const contentHtml = article.content
      ? article.content
          .split('\n\n')
          .filter(Boolean)
          .map((para: string) => `<p class="mb-4 text-navy-700 leading-relaxed">${para.replace(/\n/g, '<br />')}</p>`)
          .join('')
      : '';

    const pageData = {
      id: article.id,
      title: article.title,
      excerpt: article.excerpt || '',
      category: article.category || '',
      author: article.author || '',
      publishedDate: article.published_at || '',
      coverImage: article.cover_image || '',
      slug: article.slug || article.id,
      readTime: article.read_time || '',
    };

    return NextResponse.json({ page: pageData, contentHtml });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
