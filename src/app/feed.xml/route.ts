import { NextResponse } from 'next/server';
import { getPublishedArticles } from '@/lib/articles';

export const revalidate = 60;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const baseUrl = 'https://techsoe.com';
  const articles = await getPublishedArticles('long');

  const itemsXml = articles
    .map((art) => {
      const link = `${baseUrl}/blog/${art.slug}`;
      const pubDate = new Date(art.publishedAtIso).toUTCString();
      const imageUrl = art.image.startsWith('http')
        ? art.image
        : `${baseUrl}${art.image.startsWith('/') ? '' : '/'}${art.image}`;

      return `    <item>
      <title>${escapeXml(art.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <category>${escapeXml(art.category)}</category>
      <author>hi@techsoe.com (${escapeXml(art.author)})</author>
      <description><![CDATA[${art.excerpt}]]></description>
      <content:encoded><![CDATA[${art.content}]]></content:encoded>
      <enclosure url="${escapeXml(imageUrl)}" type="image/png" length="0" />
    </item>`;
    })
    .join('\n');

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>TechSoe Blog - Wawasan Digital, Software House &amp; Teknologi</title>
    <link>${baseUrl}/blog</link>
    <description>Artikel resmi TechSoe (Teknologi Inovasi Soedirman) seputar jasa pembuatan website, software house, transformasi digital, sistem informasi, dan teknologi bisnis.</description>
    <language>id-ID</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${baseUrl}/feed.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(rssXml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
    },
  });
}
