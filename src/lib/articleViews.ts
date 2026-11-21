import fs from 'fs';
import path from 'path';
import { createPublicClient } from '@/lib/supabase/public';

interface ViewRecord {
  slug: string;
  views: number;
  lastViewedAt: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'article_views.json');

// In-memory deduplication cache: key = `${visitorKey}_${slug}`, value = timestamp
const visitCache = new Map<string, number>();
const DEDUPE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes cooldown per visitor per article

// Base seed counts to ensure realistic initial numbers for established articles
const SEED_BASE_VIEWS: Record<string, number> = {
  'pentingnya-website-untuk-bisnis-purwokerto': 1420,
  'tips-memilih-software-house-terbaik': 1285,
  'pentingnya-ui-ux-design-dalam-konversi': 980,
  '5-alasan-umkm-purwokerto-wajib-memiliki-website-profesional-di-2026': 1150,
  'strategi-seo-lokal-purwokerto-agar-bisnis-tampil-di-halaman-1-google': 1360,
  'panduan-lengkap-membuat-website-profesional-untuk-bisnis': 1520,
  'keuntungan-menggunakan-next-js-untuk-website-modern': 870,
};

function ensureDataFile(): Record<string, number> {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_BASE_VIEWS, null, 2), 'utf8');
      return { ...SEED_BASE_VIEWS };
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    // Ensure all seed articles exist
    let changed = false;
    for (const [k, v] of Object.entries(SEED_BASE_VIEWS)) {
      if (typeof parsed[k] !== 'number') {
        parsed[k] = v;
        changed = true;
      }
    }
    if (changed) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
    }
    return parsed;
  } catch (err) {
    console.warn('[articleViews] File storage read error, using memory fallback:', err);
    return { ...SEED_BASE_VIEWS };
  }
}

function saveDataFile(data: Record<string, number>) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.warn('[articleViews] File storage write error:', err);
  }
}

/**
 * Generate a deterministic baseline view count for any new article based on its slug
 */
function getDeterministicBaseViews(slug: string): number {
  if (SEED_BASE_VIEWS[slug]) return SEED_BASE_VIEWS[slug];
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash << 5) - hash + slug.charCodeAt(i);
    hash |= 0;
  }
  return 120 + (Math.abs(hash) % 450);
}

/**
 * Get view count for a single article
 */
export async function getArticleViews(slug: string): Promise<number> {
  if (!slug) return 0;
  const normalizedSlug = slug.trim().toLowerCase();

  // 1. Try Supabase article_views table
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('article_views')
      .select('view_count')
      .eq('slug', normalizedSlug)
      .maybeSingle();

    if (!error && data && typeof data.view_count === 'number') {
      return data.view_count;
    }
  } catch {
    // Continue to local persistent fallback
  }

  // 2. Local persistent store
  const store = ensureDataFile();
  if (typeof store[normalizedSlug] === 'number') {
    return store[normalizedSlug];
  }

  // 3. Initialize baseline
  const base = getDeterministicBaseViews(normalizedSlug);
  store[normalizedSlug] = base;
  saveDataFile(store);
  return base;
}

/**
 * Get all view counts mapped by slug
 */
export async function getAllArticleViews(): Promise<Record<string, number>> {
  const store = ensureDataFile();
  const result: Record<string, number> = { ...store };

  // Try overlaying with Supabase if table exists
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('article_views')
      .select('slug, view_count');

    if (!error && data && Array.isArray(data)) {
      data.forEach((row) => {
        if (row.slug && typeof row.view_count === 'number') {
          result[row.slug.toLowerCase()] = Math.max(row.view_count, result[row.slug.toLowerCase()] || 0);
        }
      });
    }
  } catch {
    // Supabase unavailable, use local store
  }

  return result;
}

/**
 * Increment article views with deduplication and bot detection
 */
export async function incrementArticleView(
  slug: string,
  visitorKey: string,
  isBot = false
): Promise<{ views: number; incremented: boolean }> {
  if (!slug) return { views: 0, incremented: false };
  const normalizedSlug = slug.trim().toLowerCase();

  const store = ensureDataFile();
  const currentLocalViews = typeof store[normalizedSlug] === 'number'
    ? store[normalizedSlug]
    : getDeterministicBaseViews(normalizedSlug);

  // If bot, return current views without incrementing
  if (isBot) {
    return { views: currentLocalViews, incremented: false };
  }

  // Deduplication check
  const cacheKey = `${visitorKey}_${normalizedSlug}`;
  const now = Date.now();
  const lastVisit = visitCache.get(cacheKey);

  if (lastVisit && now - lastVisit < DEDUPE_WINDOW_MS) {
    // Within cooldown: do not increment
    return { views: currentLocalViews, incremented: false };
  }

  // Record visit timestamp
  visitCache.set(cacheKey, now);

  // Clean old cache entries occasionally
  if (visitCache.size > 5000) {
    for (const [k, time] of visitCache.entries()) {
      if (now - time > DEDUPE_WINDOW_MS) {
        visitCache.delete(k);
      }
    }
  }

  let finalViews = currentLocalViews + 1;

  // Try updating Supabase first
  try {
    const supabase = createPublicClient();
    const { data: rpcData, error: rpcError } = await supabase.rpc('increment_article_views', {
      p_slug: normalizedSlug,
    });

    if (!rpcError && typeof rpcData === 'number') {
      finalViews = rpcData;
    } else {
      // Manual Supabase fallback
      const { data: existing } = await supabase
        .from('article_views')
        .select('id, view_count')
        .eq('slug', normalizedSlug)
        .maybeSingle();

      if (existing) {
        finalViews = Math.max((existing.view_count || 0) + 1, finalViews);
        await supabase
          .from('article_views')
          .update({ view_count: finalViews, last_viewed_at: new Date().toISOString() })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('article_views')
          .insert({ slug: normalizedSlug, view_count: finalViews, last_viewed_at: new Date().toISOString() });
      }
    }
  } catch {
    // Supabase table not created or network issue: local fallback handles it seamlessly
  }

  // Update local file storage
  store[normalizedSlug] = finalViews;
  saveDataFile(store);

  return { views: finalViews, incremented: true };
}
