"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Eye, Sparkles, TrendingUp, Clock, Hash } from 'lucide-react';

export interface SidebarArticle {
  slug: string;
  title: string;
  category: string;
  image: string;
  date?: string;
  views?: number;
}

interface BlogSidebarProps {
  popularArticles: SidebarArticle[];
  recentArticles: SidebarArticle[];
  tags: string[];
}

export default function BlogSidebar({
  popularArticles,
  recentArticles,
  tags,
}: BlogSidebarProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/blog?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const topArticle = popularArticles[0];
  const rankedArticles = popularArticles.slice(1, 5);

  return (
    <aside className="space-y-8 sticky top-28">
      {/* ── 1. SEARCH WIDGET ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
        <form onSubmit={handleSearch} className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari artikel..."
            className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 transition-colors"
          />
          <button
            type="submit"
            aria-label="Cari artikel"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* ── 2. ARTIKEL POPULER (MATCHES REFERENCE IMAGE) ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
          <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h3 className="font-black text-base sm:text-lg text-slate-900 dark:text-white tracking-tight">
            Artikel Populer
          </h3>
        </div>

        {/* Top 1 Article with Large Image */}
        {topArticle && (
          <Link
            href={`/blog/${topArticle.slug}`}
            className="group block pb-5 border-b border-slate-100 dark:border-slate-800"
          >
            <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden mb-3 bg-slate-100 dark:bg-slate-800 border border-slate-100 dark:border-slate-800">
              <Image
                src={topArticle.image || '/projects/blog_1.png'}
                alt={topArticle.title}
                fill
                unoptimized
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute top-2.5 left-2.5">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-blue-600 text-white shadow-xs">
                  #1 Populer
                </span>
              </div>
            </div>
            <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
              {topArticle.title}
            </h4>
            <div className="flex items-center gap-2 mt-2 text-xs text-slate-400 dark:text-slate-500">
              <span>{topArticle.category}</span>
              <span>&bull;</span>
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3 text-blue-500" />
                {(topArticle.views || 0).toLocaleString('id-ID')}
              </span>
            </div>
          </Link>
        )}

        {/* Ranked 2..5 Articles with Numbers (Reference layout!) */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {rankedArticles.map((article, idx) => (
            <Link
              key={article.slug}
              href={`/blog/${article.slug}`}
              className="group flex items-start gap-3.5 py-3.5 first:pt-4 transition-colors"
            >
              {/* Number: 2, 3, 4, 5 */}
              <span className="text-2xl font-black text-slate-300 dark:text-slate-700 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors w-6 shrink-0 leading-none pt-0.5">
                {idx + 2}
              </span>

              <div className="min-w-0 flex-1">
                <h5 className="font-semibold text-xs sm:text-sm text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                  {article.title}
                </h5>
                <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                  <span className="truncate">{article.category}</span>
                  <span>&bull;</span>
                  <span className="flex items-center gap-1 shrink-0">
                    <Eye className="w-3 h-3 text-blue-500" />
                    {(article.views || 0).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ── 3. ARTIKEL TERBARU ── */}
      {recentArticles.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
            <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-black text-base text-slate-900 dark:text-white tracking-tight">
              Artikel Terbaru
            </h3>
          </div>

          <div className="space-y-3.5">
            {recentArticles.slice(0, 3).map((art) => (
              <Link
                key={art.slug}
                href={`/blog/${art.slug}`}
                className="group flex items-center gap-3"
              >
                <div className="relative w-16 h-12 rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-100 dark:border-slate-800">
                  <Image
                    src={art.image || '/projects/blog_1.png'}
                    alt={art.title}
                    fill
                    unoptimized
                    className="object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h5 className="font-semibold text-xs text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                    {art.title}
                  </h5>
                  <span className="text-[10px] text-slate-400 mt-0.5 block truncate">
                    {art.category}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* ── 4. TAGS CLOUD (MATCHES REFERENCE BOTTOM RIGHT) ── */}
      {tags.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 mb-3.5 pb-2 border-b border-slate-100 dark:border-slate-800">
            <Hash className="w-4 h-4 text-slate-400" />
            <h3 className="font-black text-sm uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Tags
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Link
                key={tag}
                href={`/blog?category=${encodeURIComponent(tag)}`}
                className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 border border-slate-200 dark:border-slate-700 transition-all"
              >
                {tag}
              </Link>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
