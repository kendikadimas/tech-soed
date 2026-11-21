import { NextRequest, NextResponse } from 'next/server';
import { getArticleViews, getAllArticleViews, incrementArticleView } from '@/lib/articleViews';

function isCrawler(userAgent: string): boolean {
  if (!userAgent) return false;
  return /bot|crawler|spider|crawling|slurp|bing|google|yahoo|baidu|duckduck|headless|facebookexternalhit|whatsapp|preview|lighthouse|gtmetrix/i.test(
    userAgent
  );
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const getAll = searchParams.get('all');

    if (getAll === 'true') {
      const viewsMap = await getAllArticleViews();
      return NextResponse.json({ ok: true, views: viewsMap });
    }

    const slug = searchParams.get('slug');
    if (!slug) {
      return NextResponse.json({ error: 'slug required' }, { status: 400 });
    }

    const count = await getArticleViews(slug);
    return NextResponse.json({ ok: true, views: count });
  } catch (err: any) {
    console.warn('[track-view:GET] Error:', err?.message || err);
    return NextResponse.json({ ok: true, views: 0 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const targetSlug = typeof body?.slug === 'string' ? body.slug.trim() : '';

    if (!targetSlug) {
      return NextResponse.json({ error: 'slug required' }, { status: 400 });
    }

    // Extract visitor identifier
    const userAgent = req.headers.get('user-agent') || '';
    const isBot = isCrawler(userAgent);

    const forwarded = req.headers.get('x-forwarded-for') || '';
    const realIp = req.headers.get('x-real-ip') || forwarded.split(',')[0].trim() || 'unknown-ip';
    const clientVisitorId = typeof body?.visitorId === 'string' ? body.visitorId.slice(0, 64) : '';
    const visitorKey = clientVisitorId || realIp;

    const result = await incrementArticleView(targetSlug, visitorKey, isBot);

    return NextResponse.json({
      ok: true,
      views: result.views,
      incremented: result.incremented,
    });
  } catch (err: any) {
    console.warn('[track-view:POST] Error:', err?.message || err);
    // Never fail hard on analytics
    return NextResponse.json({ ok: false, views: 0, incremented: false }, { status: 200 });
  }
}
