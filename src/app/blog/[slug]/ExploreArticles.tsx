"use client";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Eye } from 'lucide-react';

export interface ExploreArticleItem {
  slug: string;
  title: string;
  category: string;
  image: string;
  readTime: string;
  date: string;
  views: number;
}

interface ExploreArticlesProps {
  articles: ExploreArticleItem[];
  currentSlug: string;
}

export default function ExploreArticles({
  articles,
  currentSlug,
}: ExploreArticlesProps) {
  // Exclude current article
  const candidateArticles = useMemo(
    () => articles.filter((a) => a.slug !== currentSlug),
    [articles, currentSlug]
  );

  // Extract unique categories for filter pills
  const categories = useMemo(() => {
    const cats = new Set<string>();
    candidateArticles.forEach((a) => {
      if (a.category) cats.add(a.category);
    });
    return ['Trending', 'Semua', ...Array.from(cats)];
  }, [candidateArticles]);

  const [activeCategory, setActiveCategory] = useState<string>('Trending');

  // Filtered articles based on active category pill
  const filteredArticles = useMemo(() => {
    if (activeCategory === 'Trending') {
      return [...candidateArticles].sort((a, b) => b.views - a.views).slice(0, 8);
    }
    if (activeCategory === 'Semua') {
      return candidateArticles.slice(0, 8);
    }
    return candidateArticles
      .filter((a) => a.category.toLowerCase() === activeCategory.toLowerCase())
      .slice(0, 8);
  }, [candidateArticles, activeCategory]);

  if (candidateArticles.length === 0) return null;

  return (
    <section className="mt-12 sm:mt-20 pt-8 sm:pt-16 border-t border-slate-200 dark:border-slate-800">
      {/* ── SECTION HEADER (MATCHES SCREENSHOT 5) ── */}
      <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-slate-900 dark:text-white tracking-tight mb-4 sm:mb-6">
        Explore our other articles
      </h2>

      {/* ── CATEGORY FILTER PILLS ── */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2.5 mb-6 sm:mb-8 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {categories.map((cat) => {
          const isActive = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`
                px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer shrink-0
                ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }
              `}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* ── 2-COLUMN HORIZONTAL CARDS GRID (MOBILE FRIENDLY) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
        {filteredArticles.map((article) => (
          <Link
            key={article.slug}
            href={`/blog/${article.slug}`}
            className="group flex items-start gap-3 sm:gap-4 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-900/80 border border-slate-100 dark:border-slate-800/80 sm:border-transparent hover:border-slate-200 dark:hover:border-slate-750 hover:shadow-xs transition-all"
          >
            {/* Left Thumbnail (Compact & responsive on mobile) */}
            <div className="relative w-28 xs:w-32 sm:w-44 md:w-48 aspect-[16/11] sm:aspect-[4/3] rounded-xl sm:rounded-2xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-850 border border-slate-200/60 dark:border-slate-800">
              <Image
                src={article.image || '/projects/blog_1.png'}
                alt={article.title}
                fill
                unoptimized
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>

            {/* Right Meta & Title */}
            <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5 sm:py-1">
              <div>
                <h3 className="font-bold text-xs sm:text-base text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                  {article.title}
                </h3>
              </div>

              <div className="mt-2 sm:mt-3 flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                <span>{article.readTime || '5 menit'}</span>
                <span>&bull;</span>
                <span className="truncate">{article.date}</span>
                <span>&bull;</span>
                <span className="flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                  <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-500" />
                  {article.views.toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
