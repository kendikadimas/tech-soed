import React from 'react';
import { getPublishedArticles } from '@/lib/articles';
import { getAllArticleViews } from '@/lib/articleViews';
import BlogClient from './BlogClient';

export const revalidate = 60;

export default async function BlogIndexPage() {
  const [articles, viewsMap] = await Promise.all([
    getPublishedArticles('short'),
    getAllArticleViews(),
  ]);

  const baseUrl = 'https://techsoe.com';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'TechSoe Insights & Blog',
    description:
      'Artikel, berita rilis, serah terima proyek, dan wawasan teknologi dari TechSoe Software House Purwokerto.',
    url: `${baseUrl}/blog`,
    inLanguage: 'id-ID',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: articles.length,
      itemListElement: articles.map((art, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${baseUrl}/blog/${art.slug}`,
        name: art.title,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BlogClient initialArticles={articles} initialViewsMap={viewsMap} />
    </>
  );
}
