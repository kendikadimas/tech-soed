import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';

const SITE_HOST = 'techsoe.com';
const SITE_URL = `https://${SITE_HOST}`;
const INDEXNOW_KEY = process.env.INDEXNOW_KEY || '7f4c9a2e8b1d4065a3c9e7f12b8d5041';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawSlug = typeof body?.slug === 'string' ? body.slug.trim() : '';
    const slug = rawSlug.replace(/^\/+|\/+$/g, '');

    // 1. Immediately purge Next.js ISR cache so SSR HTML, Sitemap, RSS, and LLMs.txt reflect the new article right away
    revalidatePath('/');
    revalidatePath('/blog');
    revalidatePath('/sitemap.xml');
    revalidatePath('/llms.txt');
    revalidatePath('/llms-full.txt');
    revalidatePath('/feed.xml');
    if (slug) {
      revalidatePath(`/blog/${slug}`);
    }

    // 2. Notify IndexNow (Bing -> ChatGPT Search, DuckDuckGo, Yandex, Seznam)
    const urlList = [
      `${SITE_URL}/blog`,
      `${SITE_URL}/llms.txt`,
      `${SITE_URL}/llms-full.txt`,
      `${SITE_URL}/feed.xml`,
    ];
    if (slug) {
      urlList.unshift(`${SITE_URL}/blog/${slug}`);
    }

    let indexNowStatus = 0;
    try {
      const indexNowRes = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify({
          host: SITE_HOST,
          key: INDEXNOW_KEY,
          keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
          urlList,
        }),
      });
      indexNowStatus = indexNowRes.status;
    } catch (pingErr) {
      console.warn('IndexNow ping skipped/failed:', pingErr);
    }

    return NextResponse.json({
      ok: true,
      revalidated: true,
      indexNowStatus,
      urls: urlList,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Ping failed' },
      { status: 500 }
    );
  }
}
