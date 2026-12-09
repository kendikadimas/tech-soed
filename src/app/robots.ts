import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/blog/', '/llms.txt', '/llms-full.txt', '/feed.xml'],
        disallow: ['/admin', '/admin/', '/api/admin/'],
      },
      {
        userAgent: [
          'OAI-SearchBot',
          'ChatGPT-User',
          'GPTBot',
          'ClaudeBot',
          'Claude-SearchBot',
          'Claude-User',
          'anthropic-ai',
          'PerplexityBot',
          'Perplexity-User',
          'Googlebot',
          'Google-Extended',
          'GoogleOther',
          'Bingbot',
          'Applebot',
          'Applebot-Extended',
          'DuckAssistBot',
          'Meta-ExternalAgent',
          'Meta-ExternalFetcher',
          'cohere-ai',
          'YouBot',
          'CCBot',
        ],
        allow: ['/', '/blog/', '/llms.txt', '/llms-full.txt', '/feed.xml'],
        disallow: ['/admin', '/admin/', '/api/admin/'],
      },
    ],
    host: 'https://techsoe.com',
    sitemap: 'https://techsoe.com/sitemap.xml',
  };
}
