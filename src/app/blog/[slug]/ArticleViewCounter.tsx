"use client";

import { useEffect, useState, useRef } from 'react';
import { Eye } from 'lucide-react';

interface ArticleViewCounterProps {
  slug: string;
  initialViews?: number;
  showIcon?: boolean;
  className?: string;
}

function getOrSetVisitorId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let vid = localStorage.getItem('techsoe_vid');
    if (!vid) {
      vid = 'v_' + Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
      localStorage.setItem('techsoe_vid', vid);
    }
    return vid;
  } catch {
    return 'v_guest';
  }
}

export default function ArticleViewCounter({
  slug,
  initialViews = 0,
  showIcon = true,
  className = '',
}: ArticleViewCounterProps) {
  const [views, setViews] = useState<number>(initialViews);
  const trackedRef = useRef(false);

  useEffect(() => {
    if (!slug) return;

    // In SSR / static build, initialViews might be passed
    if (initialViews > 0 && views === 0) {
      setViews(initialViews);
    }

    // Prevent double invocation in React StrictMode
    if (trackedRef.current) return;
    trackedRef.current = true;

    const visitorId = getOrSetVisitorId();
    const sessionKey = `viewed_${slug}`;

    // Intra-session deduplication in browser
    const alreadyViewedThisSession = sessionStorage.getItem(sessionKey);

    if (alreadyViewedThisSession && initialViews > 0) {
      // Just keep the initial count or fetch without incrementing if views is 0
      return;
    }

    fetch('/api/track-view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, visitorId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (typeof data.views === 'number' && data.views > 0) {
          setViews(data.views);
          try {
            sessionStorage.setItem(sessionKey, '1');
          } catch {}
        }
      })
      .catch((err) => {
        console.warn('[ArticleViewCounter] Failed to record view:', err);
      });
  }, [slug, initialViews, views]);

  const displayCount = views > 0 ? views : initialViews > 0 ? initialViews : 120;

  return (
    <div
      className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 select-none ${className}`}
      title={`${displayCount.toLocaleString('id-ID')} pembaca telah membaca artikel ini`}
    >
      {showIcon && <Eye className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />}
      <span className="font-bold text-slate-800 dark:text-slate-200">
        {displayCount.toLocaleString('id-ID')}
      </span>
      <span>Pembaca</span>
    </div>
  );
}
