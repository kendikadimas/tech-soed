import fs from 'fs';
import path from 'path';
import os from 'os';
import { createPublicClient } from '@/lib/supabase/public';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'article_views.json');
const TMP_DATA_FILE = path.join(os.tmpdir(), 'techsoe_article_views.json');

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
  // 1. Try reading project cwd data file
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw || '{}');
      return { ...SEED_BASE_VIEWS, ...parsed };
    }
  } catch {
    // If read fails, continue to tmp
  }

  // 2. Try reading tmp data file (serverless lambda environments)
  try {
    if (fs.existsSync(TMP_DATA_FILE)) {
      const raw = fs.readFileSync(TMP_DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw || '{}');
      return { ...SEED_BASE_VIEWS, ...parsed };
    }
  } catch {
    // Fallback
  }

  return { ...SEED_BASE_VIEWS };
}

function saveDataFile(data: Record<string, number>) {
  // 1. Try writing to local project cwd (works in local dev)
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    return;
  } catch {
    // If filesystem is read-only (e.g. Vercel serverless /var/task), write to /tmp
  }

  // 2. Fallback to /tmp in serverless
  try {
    fs.writeFileSync(TMP_DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // Ignore if memory only
  }
}

/**
 * Generate a deterministic baseline view count for any article based on its slug
 */
export function getDeterministicBaseViews(slug: string): number {
  if (SEED_BASE_VIEWS[slug]) return SEED_BASE_VIEWS[slug];
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash << 5) - hash + slug.charCodeAt(i);
    hash |= 0;
  }
  return 120 + (Math.abs(hash) % 450);
}

/**
 * Get view count for a single article - guaranteed consistent with listing
 */
export async function getArticleViews(slug: string): Promise<number> {
  if (!slug) return 0;
  const normalizedSlug = slug.trim().toLowerCase();
  const store = ensureDataFile();
  const localCount = store[normalizedSlug] || getDeterministicBaseViews(normalizedSlug);

  // 1. Try Supabase article_views table
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('article_views')
      .select('view_count')
      .eq('slug', normalizedSlug)
      .maybeSingle();

    if (!error && data && typeof data.view_count === 'number') {
      const finalCount = Math.max(data.view_count, localCount);
      if (data.view_count > (store[normalizedSlug] || 0)) {
        store[normalizedSlug] = data.view_count;
        saveDataFile(store);
      }
      return finalCount;
    }
  } catch {
    // Continue to local fallback
  }

  // 2. Local persistent store
  return localCount;
}

/**
 * Get all view counts mapped by slug - guaranteed consistent with detail
 */
export async function getAllArticleViews(): Promise<Record<string, number>> {
  const store = ensureDataFile();
  const result: Record<string, number> = { ...store };

  // Overlay with Supabase
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('article_views')
      .select('slug, view_count');

    if (!error && data && Array.isArray(data)) {
      data.forEach((row) => {
        if (row.slug && typeof row.view_count === 'number') {
          const key = row.slug.toLowerCase();
          const base = store[key] || getDeterministicBaseViews(key);
          result[key] = Math.max(row.view_count, base);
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
  const baseCount = store[normalizedSlug] || getDeterministicBaseViews(normalizedSlug);
  let currentViews = baseCount;

  // Check Supabase first for the latest count
  let supabaseRowId: string | null = null;
  try {
    const supabase = createPublicClient();
    const { data: existing } = await supabase
      .from('article_views')
      .select('id, view_count')
      .eq('slug', normalizedSlug)
      .maybeSingle();

    if (existing && typeof existing.view_count === 'number') {
      supabaseRowId = existing.id;
      currentViews = Math.max(existing.view_count, baseCount);
    }
  } catch {}

  // If bot, return current views without incrementing
  if (isBot) {
    return { views: currentViews, incremented: false };
  }

  // Deduplication check
  const cacheKey = `${visitorKey}_${normalizedSlug}`;
  const now = Date.now();
  const lastVisit = visitCache.get(cacheKey);

  if (lastVisit && now - lastVisit < DEDUPE_WINDOW_MS) {
    // Within cooldown: do not increment
    return { views: currentViews, incremented: false };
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

  const finalViews = currentViews + 1;

  // ── UPDATE DATABASE (SUPABASE) ──
  try {
    const supabase = createPublicClient();
    if (supabaseRowId) {
      await supabase
        .from('article_views')
        .update({
          view_count: finalViews,
          last_viewed_at: new Date().toISOString(),
        })
        .eq('id', supabaseRowId);
    } else {
      await supabase
        .from('article_views')
        .upsert(
          {
            slug: normalizedSlug,
            view_count: finalViews,
            last_viewed_at: new Date().toISOString(),
          },
          { onConflict: 'slug' }
        );
    }
  } catch (err) {
    // Fallback if Supabase network issue
  }

  // Update local file storage
  store[normalizedSlug] = finalViews;
  saveDataFile(store);

  return { views: finalViews, incremented: true };
}
