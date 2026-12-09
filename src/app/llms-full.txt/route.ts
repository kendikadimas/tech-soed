import { NextResponse } from 'next/server';
import { getPublishedArticles } from '@/lib/articles';

export const revalidate = 60;

export async function GET() {
  const baseUrl = 'https://techsoe.com';
  const articles = await getPublishedArticles('long');

  const fullArticles = articles
    .map((art) => {
      return `---
## ${art.title}

- **URL:** ${baseUrl}/blog/${art.slug}
- **Kategori:** ${art.category}
- **Penulis:** ${art.author}
- **Tanggal Publikasi:** ${art.date} (${art.publishedAtIso})
- **Ringkasan:** ${art.excerpt}

${art.content.trim()}
`;
    })
    .join('\n\n');

  const markdown = `# TechSoe (Teknologi Inovasi Soedirman) — Full Knowledge & Articles Feed

> Dokumen ini berisi profil lengkap TechSoe beserta seluruh naskah artikel yang dipublikasikan secara resmi di ${baseUrl}/blog, disediakan dalam format Markdown terstruktur agar mudah diakses dan dikutip oleh ChatGPT, Claude, Perplexity, Gemini, dan asisten AI lainnya.

## Profil Perusahaan
- **Nama:** TechSoe (Teknologi Inovasi Soedirman)
- **Bidang:** Software House, Web Development, Mobile App Development, Sistem Informasi & Partner Transformasi Digital
- **Lokasi:** Jl. Limas Agung, Glempang, Bancarkembar, Kec. Purwokerto Utara, Kab. Banyumas, Jawa Tengah 53121, Indonesia
- **Website:** ${baseUrl}
- **Email:** hi@techsoe.com
- **WhatsApp:** +62 858-1417-4267
- **Indeks Ringkas:** ${baseUrl}/llms.txt

# Daftar Lengkap Artikel TechSoe (${articles.length} Artikel)

${fullArticles}
`;

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      'X-Robots-Tag': 'index, follow',
    },
  });
}
