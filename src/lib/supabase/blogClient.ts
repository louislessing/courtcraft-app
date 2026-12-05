import { createClient } from '@supabase/supabase-js';

const BLOG_SUPABASE_URL = process.env.BLOG_SUPABASE_URL!;
const BLOG_SUPABASE_ANON_KEY = process.env.BLOG_SUPABASE_ANON_KEY!;

export function createBlogClient() {
  return createClient(BLOG_SUPABASE_URL, BLOG_SUPABASE_ANON_KEY);
}

export interface BlogArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  target_keyword: string;
  secondary_keywords: string[];
  meta_title: string | null;
  meta_description: string | null;
  word_count: number;
  estimated_traffic: number;
  seo_score: number;
  article_status: string;
  published_at: string;
  source_app: string;
  created_at: string;
  updated_at: string;
}

export type BlogArticleListing = Pick<
  BlogArticle,
  'id' | 'title' | 'slug' | 'excerpt' | 'target_keyword' | 'secondary_keywords' | 'meta_title' | 'meta_description' | 'word_count' | 'published_at'
>;

export async function fetchPublishedArticles(): Promise<BlogArticleListing[]> {
  const supabase = createBlogClient();
  const { data, error } = await supabase
    .from('blog_articles')
    .select('id, title, slug, excerpt, target_keyword, secondary_keywords, meta_title, meta_description, word_count, published_at')
    .eq('article_status', 'published')
    .order('published_at', { ascending: false });

  if (error) {
    console.error('Blog fetch error:', error.message);
    return [];
  }
  return (data || []) as BlogArticleListing[];
}

export async function fetchArticleBySlug(slug: string): Promise<BlogArticle | null> {
  const supabase = createBlogClient();
  const { data, error } = await supabase
    .from('blog_articles')
    .select('id, title, slug, excerpt, content, target_keyword, secondary_keywords, meta_title, meta_description, word_count, published_at, estimated_traffic, seo_score, article_status, source_app, created_at, updated_at')
    .eq('slug', slug)
    .eq('article_status', 'published')
    .maybeSingle();

  if (error) {
    console.error('Blog article fetch error:', error.message);
    return null;
  }
  return data as BlogArticle | null;
}
