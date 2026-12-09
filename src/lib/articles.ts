import { createPublicClient } from '@/lib/supabase/public';
import { blogPosts as staticBlogPosts } from '@/lib/blogData';

export interface PublishedArticle {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  author: string;
  image: string;
  readTime: string;
  date: string;
  publishedAtIso: string;
  updatedAtIso: string;
}

const INDONESIAN_MONTHS: Record<string, number> = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
};

function parseIndonesianDateToIso(dateStr?: string): string {
  if (!dateStr) return new Date().toISOString();
  const parsedDirect = Date.parse(dateStr);
  if (!Number.isNaN(parsedDirect)) {
    return new Date(parsedDirect).toISOString();
  }
  const match = dateStr.trim().match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = INDONESIAN_MONTHS[match[2].toLowerCase()];
    const year = parseInt(match[3], 10);
    if (month !== undefined) {
      return new Date(Date.UTC(year, month, day, 0, 0, 0)).toISOString();
    }
  }
  return new Date().toISOString();
}

function formatIndonesianDate(
  isoDate?: string | null,
  monthFormat: 'short' | 'long' = 'short'
): string {
  if (!isoDate) return 'Terbaru';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Terbaru';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: monthFormat,
    year: 'numeric',
  });
}

function normalizeImageUrl(url?: string | null): string {
  if (!url) return '/projects/blog_1.png';
  if (url.startsWith('https://techsoe.com/') || url.startsWith('http://techsoe.com/')) {
    return url.replace(/^https?:\/\/(www\.)?techsoe\.com/, '');
  }
  return url;
}

function mapStaticFallback(): PublishedArticle[] {
  return staticBlogPosts.map((post) => {
    const iso = parseIndonesianDateToIso(post.date);
    return {
      id: post.id,
      slug: post.slug,
      title: post.title,
      category: post.category || 'Bisnis & Teknologi',
      excerpt: post.excerpt || '',
      content: post.content || '',
      author: post.author || 'TechSoe Team',
      image: normalizeImageUrl(post.image),
      readTime: post.readTime || '4 Menit Baca',
      date: post.date || 'Terbaru',
      publishedAtIso: iso,
      updatedAtIso: iso,
    };
  });
}

export async function getPublishedArticles(
  monthFormat: 'short' | 'long' = 'short'
): Promise<PublishedArticle[]> {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('articles')
      .select(
        'id, slug, title, category, excerpt, content, author, image_url, read_time, created_at, updated_at'
      )
      .eq('published', true)
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      return data.map((art) => {
        const createdIso = art.created_at
          ? new Date(art.created_at).toISOString()
          : new Date().toISOString();
        const updatedIso = art.updated_at
          ? new Date(art.updated_at).toISOString()
          : createdIso;

        return {
          id: String(art.id),
          slug: art.slug,
          title: art.title,
          category: art.category || 'Bisnis & Teknologi',
          excerpt: art.excerpt || '',
          content: art.content || '',
          author: art.author || 'TechSoe Team',
          image: normalizeImageUrl(art.image_url),
          readTime: art.read_time || '4 Menit Baca',
          date: formatIndonesianDate(art.created_at, monthFormat),
          publishedAtIso: createdIso,
          updatedAtIso: updatedIso,
        };
      });
    }
  } catch (err) {
    console.warn('getPublishedArticles: fallback to static blogPosts', err);
  }

  return mapStaticFallback();
}

export async function getPublishedArticleBySlug(
  slug: string
): Promise<PublishedArticle | null> {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('articles')
      .select('*')
      .eq('slug', slug)
      .eq('published', true)
      .maybeSingle();

    if (!error && data) {
      const createdIso = data.created_at
        ? new Date(data.created_at).toISOString()
        : new Date().toISOString();
      const updatedIso = data.updated_at
        ? new Date(data.updated_at).toISOString()
        : createdIso;

      return {
        id: String(data.id),
        slug: data.slug,
        title: data.title,
        category: data.category || 'Bisnis & Teknologi',
        excerpt: data.excerpt || '',
        content: data.content || '',
        author: data.author || 'TechSoe Team',
        image: normalizeImageUrl(data.image_url),
        readTime: data.read_time || '4 Menit Baca',
        date: formatIndonesianDate(data.created_at, 'long'),
        publishedAtIso: createdIso,
        updatedAtIso: updatedIso,
      };
    }
  } catch (err) {
    console.warn('getPublishedArticleBySlug: fallback to static blogPosts', err);
  }

  const staticMatch = staticBlogPosts.find((p) => p.slug === slug);
  if (!staticMatch) return null;

  const iso = parseIndonesianDateToIso(staticMatch.date);
  return {
    id: staticMatch.id,
    slug: staticMatch.slug,
    title: staticMatch.title,
    category: staticMatch.category || 'Bisnis & Teknologi',
    excerpt: staticMatch.excerpt || '',
    content: staticMatch.content || '',
    author: staticMatch.author || 'TechSoe Team',
    image: normalizeImageUrl(staticMatch.image),
    readTime: staticMatch.readTime || '4 Menit Baca',
    date: staticMatch.date || 'Terbaru',
    publishedAtIso: iso,
    updatedAtIso: iso,
  };
}
