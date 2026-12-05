import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('blog_articles')
      .select('id, title, excerpt, category, author, cover_image, slug, read_time, published_at, status')
      .eq('status', 'published')
      .order('published_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const posts = (data || []).map((article) => ({
      id: article.id,
      title: article.title,
      excerpt: article.excerpt || '',
      category: article.category || '',
      author: article.author || '',
      publishedDate: article.published_at || '',
      coverImage: article.cover_image || '',
      slug: article.slug || article.id,
      readTime: article.read_time || '',
    }));

    return NextResponse.json({ posts });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
