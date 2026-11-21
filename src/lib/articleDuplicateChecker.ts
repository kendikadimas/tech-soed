import { blogPosts as defaultBlogPosts } from './blogData';
import { createClient } from './supabase/client';

export interface ExistingArticleRef {
  id?: string;
  title: string;
  slug?: string;
  category?: string;
  image_url?: string;
  excerpt?: string;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  isExact: boolean;
  matchedTitle?: string;
  matchedSlug?: string;
  matchedSource?: 'database' | 'default';
  reason?: string;
}

/**
 * Standardize text for similarity / duplicate comparison:
 * lowercase, removes punctuation/symbols, condenses extra whitespace.
 */
export function normalizeText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove accents
    .replace(/[^\w\s]/gi, ' ')       // replace symbols with spaces
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generate slug URL from title string
 */
export function generateSlug(title: string): string {
  return (title || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Fetch all existing articles (from Supabase articles table, merged with fallback defaultBlogPosts).
 * Cached / deduplicated by title and slug.
 */
export async function fetchAllExistingArticles(): Promise<ExistingArticleRef[]> {
  const list: ExistingArticleRef[] = [];
  const seenSlugs = new Set<string>();

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('articles')
      .select('id, title, slug, category, image_url, excerpt')
      .order('created_at', { ascending: false });

    if (!error && data) {
      data.forEach((item) => {
        if (item.title) {
          list.push({
            id: item.id,
            title: item.title,
            slug: item.slug,
            category: item.category || 'Bisnis & Teknologi',
            image_url: item.image_url || '/projects/blog_1.png',
            excerpt: item.excerpt || '',
          });
          if (item.slug) seenSlugs.add(item.slug.toLowerCase());
        }
      });
    }
  } catch (err) {
    console.error('Failed to fetch existing articles for duplicate check:', err);
  }

  // Also include default blog posts so we never duplicate seed/preset articles
  defaultBlogPosts.forEach((post) => {
    if (post.slug && !seenSlugs.has(post.slug.toLowerCase())) {
      list.push({
        id: post.id,
        title: post.title,
        slug: post.slug,
        category: post.category || 'Bisnis & Teknologi',
        image_url: post.image || '/projects/blog_1.png',
        excerpt: post.excerpt || '',
      });
      seenSlugs.add(post.slug.toLowerCase());
    }
  });

  return list;
}

/**
 * Check if the candidate title is duplicate against existing articles.
 */
export function checkArticleDuplicate(
  candidateTitle: string,
  existingArticles: ExistingArticleRef[],
  currentArticleId?: string
): DuplicateCheckResult {
  const cleanCandidate = normalizeText(candidateTitle);
  const candidateSlug = generateSlug(candidateTitle);

  if (!cleanCandidate || cleanCandidate.length < 5) {
    return { isDuplicate: false, isExact: false };
  }

  // Filter out the current article if editing
  const targets = existingArticles.filter(
    (art) => !currentArticleId || art.id !== currentArticleId
  );

  for (const item of targets) {
    const cleanExisting = normalizeText(item.title);
    const existingSlug = item.slug ? item.slug.toLowerCase() : generateSlug(item.title);

    // Exact Title match
    if (cleanCandidate === cleanExisting) {
      return {
        isDuplicate: true,
        isExact: true,
        matchedTitle: item.title,
        matchedSlug: item.slug,
        reason: 'Judul persis sama dengan artikel yang sudah ada.',
      };
    }

    // Exact Slug match
    if (candidateSlug && candidateSlug === existingSlug) {
      return {
        isDuplicate: true,
        isExact: true,
        matchedTitle: item.title,
        matchedSlug: item.slug,
        reason: 'URL Slug yang dihasilkan bertabrakan dengan artikel yang sudah ada.',
      };
    }

    // High similarity check (Token overlap)
    const wordsA = new Set(cleanCandidate.split(' ').filter((w) => w.length > 2));
    const wordsB = new Set(cleanExisting.split(' ').filter((w) => w.length > 2));

    if (wordsA.size >= 4 && wordsB.size >= 4) {
      let common = 0;
      wordsA.forEach((w) => {
        if (wordsB.has(w)) common++;
      });

      const similarity = (2 * common) / (wordsA.size + wordsB.size);

      // If more than 85% overlap
      if (similarity >= 0.85) {
        return {
          isDuplicate: true,
          isExact: false,
          matchedTitle: item.title,
          matchedSlug: item.slug,
          reason: `Sangat mirip (${Math.round(similarity * 100)}% kesamaan kata) dengan artikel yang sudah ada.`,
        };
      }
    }
  }

  return { isDuplicate: false, isExact: false };
}
