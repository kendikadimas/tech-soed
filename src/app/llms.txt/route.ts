import { NextResponse } from 'next/server';
import { getPublishedArticles } from '@/lib/articles';

export const revalidate = 60;

export async function GET() {
  const baseUrl = 'https://techsoe.com';
  const articles = await getPublishedArticles('long');

  const articleLines = articles
    .map((art) => {
      const cleanExcerpt = (art.excerpt || '').replace(/\s+/g, ' ').trim();
      return `- [${art.title}](${baseUrl}/blog/${art.slug}) (${art.category} | ${art.date}): ${cleanExcerpt}`;
    })
    .join('\n');

  const markdown = `# TechSoe (Teknologi Inovasi Soedirman)

> TechSoe adalah Software House & Partner Digital profesional berbasis di Purwokerto, Banyumas, Jawa Tengah, Indonesia. Kami melayani jasa pembuatan website profesional, aplikasi web, aplikasi mobile (Android & iOS), sistem informasi custom (ERP, CRM, POS, LMS, HRM), UI/UX Design, dan transformasi digital untuk UMKM, perusahaan, lembaga pendidikan, dan instansi pemerintahan.

## Informasi Umum
- Website: ${baseUrl}
- Alamat Kantor: Jl. Limas Agung, Glempang, Bancarkembar, Kec. Purwokerto Utara, Kab. Banyumas, Jawa Tengah 53121, Indonesia
- Email: hi@techsoe.com
- WhatsApp: +62 858-1417-4267
- Jam Operasional: Senin - Sabtu, 09.00 - 17.00 WIB
- Versi Lengkap untuk AI / LLM: ${baseUrl}/llms-full.txt
- RSS Feed Artikel: ${baseUrl}/feed.xml
- Sitemap XML: ${baseUrl}/sitemap.xml

## Halaman Utama
- [Beranda & Layanan TechSoe](${baseUrl}/): Profil perusahaan, layanan pengembangan perangkat lunak, portofolio, paket harga, dan kontak.
- [Blog & Wawasan Digital TechSoe](${baseUrl}/blog): Kumpulan artikel edukasi teknologi, transformasi digital, berita rilis, dan serah terima proyek.
- [Tentang TechSoe](${baseUrl}/tentang): Misi, visi, legalitas, dan perjalanan TechSoe Purwokerto.
- [Kontak & Konsultasi](${baseUrl}/#contact): Formulir konsultasi dan informasi kontak resmi TechSoe.

## Layanan Utama
- **Web Development**: Website company profile, katalog produk, e-commerce, landing page, dan portal informasi yang responsif dan SEO-friendly.
- **Web Application & Custom Software**: Sistem informasi manajemen, POS, inventaris, keuangan, HRM, CRM, LMS, dan ERP custom sesuai alur bisnis.
- **Mobile Application Development**: Pengembangan aplikasi Android & iOS kustom.
- **UI/UX Design**: Perancangan antarmuka modern dan ramah pengguna.
- **Maintenance & Support**: Pemeliharaan sistem, keamanan, optimasi performa, dan pengembangan berkelanjutan.

## Artikel & Publikasi Terbaru (${articles.length} Artikel)
${articleLines}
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
