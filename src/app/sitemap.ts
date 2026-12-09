import { MetadataRoute } from 'next';
import { getPortfolioImageUrls } from '@/lib/projects';
import { getPublishedArticles } from '@/lib/articles';

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://techsoe.com';

  const [portfolioImages, articles] = await Promise.all([
    getPortfolioImageUrls(),
    getPublishedArticles(),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1.0,
      images: portfolioImages,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: articles[0]?.updatedAtIso ? new Date(articles[0].updatedAtIso) : new Date(),
      changeFrequency: 'daily',
      priority: 0.95,
    },
    {
      url: `${baseUrl}/tentang`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/syarat-dan-ketentuan`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/kebijakan-privasi`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  const articleRoutes: MetadataRoute.Sitemap = articles.map((art) => ({
    url: `${baseUrl}/blog/${art.slug}`,
    lastModified: new Date(art.updatedAtIso || art.publishedAtIso),
    changeFrequency: 'weekly',
    priority: 0.85,
    images: art.image
      ? [
          art.image.startsWith('http')
            ? art.image
            : `${baseUrl}${art.image.startsWith('/') ? '' : '/'}${art.image}`,
        ]
      : undefined,
  }));

  return [...staticRoutes, ...articleRoutes];
}
