"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Sparkles,
  Calendar,
  Clock,
  Search,
  Tag,
  BookOpen,
  ChevronRight,
  Eye,
} from 'lucide-react';
import { blogPosts as defaultBlogPosts } from '@/lib/blogData';
import { createClient } from '@/lib/supabase/client';

const getCategoryBadgeClass = (cat?: string) => {
  const c = cat?.toLowerCase() || '';
  if (c.includes('serah terima') || c.includes('handover')) {
    return 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  }
  if (c.includes('berita') || c.includes('rilis') || c.includes('press')) {
    return 'bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';
  }
  return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
};

export default function BlogIndexPage() {
  const [articles, setArticles] = useState<any[]>(defaultBlogPosts);
  const [viewsMap, setViewsMap] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [loading, setLoading] = useState(true);

  // Read URL search params on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q') || params.get('search');
      const cat = params.get('category');
      if (q) setSearchQuery(q);
      if (cat) setSelectedCategory(cat);
    }
  }, []);

  // Fetch articles from Supabase + views from track-view API
  useEffect(() => {
    const fetchArticles = async () => {
      setLoading(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('articles')
          .select('*')
          .eq('published', true)
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const mapped = data.map((art) => ({
            id: art.id,
            slug: art.slug,
            title: art.title,
            category: art.category || 'Bisnis & Teknologi',
            excerpt: art.excerpt || '',
            image: art.image_url
              ? art.image_url.replace(/^https?:\/\/(www\.)?techsoe\.com/, '')
              : '/projects/blog_1.png',
            author: art.author || 'TechSoe Team',
            readTime: art.read_time || '4 Menit Baca',
            date: art.created_at
              ? new Date(art.created_at).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : 'Terbaru',
          }));
          setArticles(mapped);
        } else {
          setArticles(defaultBlogPosts);
        }
      } catch (err) {
        console.warn('BlogIndexPage: using fallback defaultBlogPosts', err);
        setArticles(defaultBlogPosts);
      } finally {
        setLoading(false);
      }
    };

    fetchArticles();

    // Fetch real view counts for all articles
    fetch('/api/track-view?all=true')
      .then((res) => res.json())
      .then((data) => {
        if (data?.views && typeof data.views === 'object') {
          setViewsMap(data.views);
        }
      })
      .catch(() => {});
  }, []);

  // Filter Categories list
  const categories = [
    'Semua',
    'Berita & Rilis',
    'Serah Terima Proyek',
    'Bisnis & Teknologi',
    'Web Development',
    'Mobile Apps',
    'UI/UX Design',
    'Tutorial & Tips',
  ];

  // Filtered articles
  const filteredArticles = useMemo(() => {
    return articles.filter((art) => {
      const matchCategory =
        selectedCategory === 'Semua' ||
        art.category?.toLowerCase() === selectedCategory.toLowerCase() ||
        art.category?.toLowerCase().includes(selectedCategory.toLowerCase());

      const matchSearch =
        !searchQuery.trim() ||
        art.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        art.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
        art.category.toLowerCase().includes(searchQuery.toLowerCase());

      return matchCategory && matchSearch;
    });
  }, [articles, selectedCategory, searchQuery]);

  const featuredArticle = filteredArticles[0];
  const gridArticles = filteredArticles.slice(1);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 pb-24 transition-colors">
      {/* ================= 1. HERO SECTION ================= */}
      <section className="pt-32 sm:pt-40 pb-12 sm:pb-16 px-5 sm:px-6 relative border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            Wawasan &amp; Edukasi Digital
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white leading-[1.15] tracking-tight">
            Blog &amp; Artikel Resmi <span className="text-blue-600 dark:text-blue-400">TechSoe</span>
          </h1>

          <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
            Eksplorasi mendalam seputar arsitektur website modern, strategi transformasi digital,
            perancangan UI/UX, dan tips teknologi dari tim engineer TechSoe.
          </p>

          {/* Search Box */}
          <div className="max-w-xl mx-auto pt-2">
            <div className="relative flex items-center bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/10 rounded-2xl shadow-xs transition-all">
              <Search className="w-5 h-5 text-slate-400 ml-4 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari topik artikel (contoh: Website, UI/UX, Software House)..."
                className="w-full bg-transparent px-3 py-3.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="mr-3 px-2 py-1 text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 rounded-lg cursor-pointer transition"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-3">
            {categories.map((cat) => {
              const isActive = selectedCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm scale-105'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= 2. MAIN ARTICLES SECTION ================= */}
      <main className="max-w-7xl mx-auto px-5 sm:px-6 pt-10 sm:pt-14 space-y-12">
        {/* FEATURED ARTICLE */}
        {featuredArticle && (
          <div className="relative group">
            <Link
              href={`/blog/${featuredArticle.slug}`}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm hover:shadow-xl hover:border-blue-400 dark:hover:border-blue-600 transition-all duration-300"
            >
              {/* Image Preview */}
              <div className="lg:col-span-7 relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                <Image
                  src={featuredArticle.image}
                  alt={featuredArticle.title}
                  fill
                  unoptimized
                  className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                />
                <div className="absolute top-4 left-4">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-sm">
                    <Sparkles className="w-3 h-3" />
                    Artikel Unggulan
                  </span>
                </div>
              </div>

              {/* Text Info */}
              <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getCategoryBadgeClass(featuredArticle.category)}`}>
                      {featuredArticle.category}
                    </span>
                    <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {featuredArticle.readTime}
                    </span>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {featuredArticle.title}
                  </h2>

                  <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base leading-relaxed line-clamp-3">
                    {featuredArticle.excerpt}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>{featuredArticle.author}</span>
                    <span>&bull;</span>
                    <span>{featuredArticle.date}</span>
                    {viewsMap[featuredArticle.slug.toLowerCase()] && (
                      <>
                        <span>&bull;</span>
                        <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300 font-bold">
                          <Eye className="w-3.5 h-3.5 text-blue-500" />
                          {viewsMap[featuredArticle.slug.toLowerCase()].toLocaleString('id-ID')}
                        </span>
                      </>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-sm font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-1 transition-transform">
                    Baca Artikel <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </Link>
          </div>
        )}

        {/* ARTICLES GRID */}
        <div>
          {featuredArticle && (
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mb-6">
              Artikel Lainnya
            </h3>
          )}

          {gridArticles.length === 0 ? (
            <div className="p-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <BookOpen className="w-12 h-12 mx-auto text-slate-400" />
              <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                Tidak ada artikel yang cocok
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                Coba gunakan kata kunci pencarian lain atau pilih kategori yang berbeda.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('Semua');
                }}
                className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer hover:bg-blue-700 transition-all"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {gridArticles.map((post) => {
                const views = viewsMap[post.slug?.toLowerCase()] || 0;
                return (
                  <Link
                    key={post.id || post.slug}
                    href={`/blog/${post.slug}`}
                    className="group bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between hover:shadow-xl hover:border-blue-400 dark:hover:border-blue-600 hover:-translate-y-1 transition-all duration-300"
                  >
                    <div>
                      {/* Thumbnail Image */}
                      <div className="relative w-full aspect-[16/10] rounded-2xl overflow-hidden mb-4 bg-slate-100 dark:bg-slate-800">
                        <Image
                          src={post.image}
                          alt={post.title}
                          fill
                          unoptimized
                          className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                        />
                        <div className="absolute top-3 left-3">
                          <span className={`px-3 py-1 rounded-full backdrop-blur-md text-[10px] font-bold border shadow-xs ${getCategoryBadgeClass(post.category)}`}>
                            {post.category}
                          </span>
                        </div>
                      </div>

                      {/* Metadata: Read Time & Views */}
                      <div className="flex items-center justify-between text-slate-400 text-[11px] font-medium mb-2">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-blue-500" />
                          <span>{post.readTime}</span>
                        </div>
                        {views > 0 && (
                          <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300 font-semibold">
                            <Eye className="w-3 h-3 text-blue-500" />
                            <span>{views.toLocaleString('id-ID')}</span>
                          </div>
                        )}
                      </div>

                      {/* Title */}
                      <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mb-2 leading-snug line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {post.title}
                      </h3>

                      {/* Excerpt */}
                      <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed line-clamp-2 mb-4">
                        {post.excerpt}
                      </p>
                    </div>

                    {/* Card Footer */}
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium text-[11px]">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{post.date}</span>
                      </div>

                      <span className="text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        Baca <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
