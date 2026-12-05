import { Metadata } from 'next';
import { fetchPublishedArticles } from '@/lib/supabase/blogClient';
import BlogListingClient from './BlogListingClient';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'The CourtCraft Blog — Legal Insights & Guides | CourtCraft Advocate',
  description:
    'Expert articles, practical guides, and legal insights for self-representing litigants navigating the UK family court system.',
  openGraph: {
    title: 'The CourtCraft Blog — Legal Insights & Guides',
    description:
      'Expert articles, practical guides, and legal insights for self-representing litigants navigating the UK family court system.',
  },
};

export default async function BlogPage() {
  const articles = await fetchPublishedArticles();
  return <BlogListingClient articles={articles} />;
}
