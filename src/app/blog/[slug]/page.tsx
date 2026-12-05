import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fetchArticleBySlug, fetchPublishedArticles } from '@/lib/supabase/blogClient';
import BlogArticleClient from './BlogArticleClient';

export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const articles = await fetchPublishedArticles();
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await fetchArticleBySlug(slug);
  if (!article) return { title: 'Article Not Found | CourtCraft' };

  return {
    title: article.meta_title || `${article.title} | CourtCraft Blog`,
    description: article.meta_description || article.excerpt || undefined,
    openGraph: {
      title: article.meta_title || article.title,
      description: article.meta_description || article.excerpt || undefined,
      type: 'article',
      publishedTime: article.published_at,
    },
    keywords: [article.target_keyword, ...(article.secondary_keywords || [])],
  };
}

export default async function BlogArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await fetchArticleBySlug(slug);
  if (!article) notFound();

  const allArticles = await fetchPublishedArticles();
  const related = allArticles
    .filter((a) => a.slug !== slug)
    .slice(0, 4);

  return <BlogArticleClient article={article} relatedArticles={related} />;
}
