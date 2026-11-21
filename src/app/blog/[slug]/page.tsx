import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ChevronRight, Hash, Calendar, Clock, Sparkles } from 'lucide-react';
import { blogPosts } from '@/lib/blogData';
import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import ArticleRenderer, { ReadingProgress } from './ArticleRenderer';
import ArticleViewCounter from './ArticleViewCounter';
import ShareButtons from './ShareButtons';
import TableOfContents from './TableOfContents';
import ExploreArticles, { ExploreArticleItem } from './ExploreArticles';
import { createPublicClient } from '@/lib/supabase/public';
import { getAllArticleViews, getArticleViews } from '@/lib/articleViews';

type Props = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = true;

// Unified article structure
interface PostItem {
  id?: string;
  slug: string;
  title: string;
  category: string;
  excerpt?: string;
  image: string;
  readTime: string;
  date: string;
}

// Normalize image URL so local techsoe.com paths map cleanly to relative paths
function normalizeImageUrl(url?: string): string {
  if (!url) return '/projects/blog_1.png';
  if (url.startsWith('https://techsoe.com/') || url.startsWith('http://techsoe.com/')) {
    return url.replace(/^https?:\/\/(www\.)?techsoe\.com/, '');
  }
  return url;
}

// Fetch all articles (Supabase published + static fallback)
async function getAllPosts(): Promise<PostItem[]> {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('articles')
      .select('id, slug, title, category, image_url, excerpt, created_at, read_time')
      .eq('published', true)
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      const dbPosts: PostItem[] = data.map((d) => ({
        id: d.id,
        slug: d.slug,
        title: d.title,
        category: d.category || 'Bisnis & Teknologi',
        excerpt: d.excerpt || '',
        image: normalizeImageUrl(d.image_url),
        readTime: d.read_time || '4 Menit Baca',
        date: d.created_at
          ? new Date(d.created_at).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
          : 'Terbaru',
      }));

      const staticMapped: PostItem[] = blogPosts.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        category: p.category,
        excerpt: p.excerpt,
        image: normalizeImageUrl(p.image),
        readTime: p.readTime,
        date: p.date,
      }));

      const seen = new Set(dbPosts.map((p) => p.slug));
      return [...dbPosts, ...staticMapped.filter((p) => !seen.has(p.slug))];
    }
  } catch (e) {
    // Fallback to static
  }

  return blogPosts.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    category: p.category,
    excerpt: p.excerpt,
    image: normalizeImageUrl(p.image),
    readTime: p.readTime,
    date: p.date,
  }));
}

async function getPost(slug: string) {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from('articles')
      .select('*')
      .eq('slug', slug)
      .eq('published', true)
      .maybeSingle();

    if (!error && data) {
      return {
        id: data.id,
        slug: data.slug,
        title: data.title,
        category: data.category || 'Bisnis & Teknologi',
        excerpt: data.excerpt || '',
        content: data.content || '',
        author: data.author || 'TechSoe Team',
        image: normalizeImageUrl(data.image_url),
        readTime: data.read_time || '5 menit Dibaca',
        date: data.created_at
          ? new Date(data.created_at).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
          : 'Terbaru',
      };
    }
  } catch (e) {
    console.warn('Error fetching article from Supabase, falling back to static:', e);
  }

  const staticPost = blogPosts.find((p) => p.slug === slug);
  if (!staticPost) return null;
  return {
    ...staticPost,
    image: normalizeImageUrl(staticPost.image),
  };
}

// Generate article tags from title + category
function generateTags(title: string, category: string): string[] {
  const tags: string[] = [];
  if (category) tags.push(category);

  const stopwords = new Set([
    'dan', 'untuk', 'yang', 'di', 'ke', 'dari', 'dengan', 'pada', 'adalah',
    'ini', 'itu', 'juga', 'atau', 'dalam', 'bagi', 'akan', 'para', 'cara',
    'apa', 'bagaimana', 'mengapa', 'sebuah', 'suatu', 'saat', 'era', 'pada',
    'the', 'and', 'for', 'with', 'in', 'of', 'to', 'a', 'an',
  ]);

  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gi, '')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !stopwords.has(w));

  words.slice(0, 4).forEach((w) => {
    const capitalized = w.charAt(0).toUpperCase() + w.slice(1);
    if (!tags.includes(capitalized)) tags.push(capitalized);
  });

  tags.push('TechSoe', 'Purwokerto', 'Website');
  return Array.from(new Set(tags)).slice(0, 6);
}

// Dynamic SEO Metadata
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) {
    return {
      title: 'Artikel Tidak Ditemukan | TechSoe',
      description: 'Konten artikel blog tidak tersedia.',
    };
  }

  const postUrl = `https://techsoe.com/blog/${post.slug}`;
  const imageUrl = post.image.startsWith('http') ? post.image : `https://techsoe.com${post.image}`;

  return {
    title: `${post.title} | TechSoe Blog`,
    description: post.excerpt,
    alternates: {
      canonical: postUrl,
    },
    keywords: [
      post.title,
      post.category,
      'jasa pembuatan website purwokerto',
      'software house banyumas',
      'techsoe blog',
    ],
    openGraph: {
      title: post.title,
      description: post.excerpt,
      url: postUrl,
      siteName: 'TechSoe',
      locale: 'id_ID',
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
      type: 'article',
      publishedTime: post.date,
      authors: [post.author || 'TechSoe Team'],
      section: post.category,
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.excerpt,
      images: [imageUrl],
    },
  };
}

// Generate static routes at build time
export async function generateStaticParams() {
  try {
    const supabase = createPublicClient();
    const { data } = await supabase.from('articles').select('slug').eq('published', true);
    if (data && data.length > 0) {
      const dynamicSlugs = data.map((art) => ({ slug: art.slug }));
      const staticSlugs = blogPosts.map((post) => ({ slug: post.slug }));
      const combined = [...staticSlugs, ...dynamicSlugs];
      const unique = Array.from(new Set(combined.map((s) => s.slug))).map((slug) => ({ slug }));
      return unique;
    }
  } catch (e) {
    // Fallback
  }

  return blogPosts.map((post) => ({
    slug: post.slug,
  }));
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const [post, allPosts, allViews] = await Promise.all([
    getPost(slug),
    getAllPosts(),
    getAllArticleViews(),
  ]);

  if (!post) {
    notFound();
  }

  const postUrl = `https://techsoe.com/blog/${post.slug}`;
  const imageUrl = post.image.startsWith('http') ? post.image : `https://techsoe.com${post.image}`;
  const currentViews = allViews[post.slug.toLowerCase()] || (await getArticleViews(post.slug));

  // Map of all articles for fast inline recommendation lookups
  const articleMap: Record<string, { slug: string; title: string; category?: string; image?: string; excerpt?: string }> = {};
  allPosts.forEach((p) => {
    articleMap[p.slug.toLowerCase()] = {
      slug: p.slug,
      title: p.title,
      category: p.category,
      image: p.image,
      excerpt: p.excerpt,
    };
  });

  // Prev / Next navigation
  const currentIndex = allPosts.findIndex((p) => p.slug === post.slug);
  const prevPost = currentIndex < allPosts.length - 1 ? allPosts[currentIndex + 1] : null;
  const nextPost = currentIndex > 0 ? allPosts[currentIndex - 1] : null;

  // Tags
  const tags = generateTags(post.title, post.category);

  // Formatted articles for Explore Section (Screenshot 5)
  const exploreArticles: ExploreArticleItem[] = allPosts.map((p) => ({
    slug: p.slug,
    title: p.title,
    category: p.category,
    image: p.image,
    readTime: p.readTime,
    date: p.date,
    views: allViews[p.slug.toLowerCase()] || 120,
  }));

  // Schema.org Structured Data
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt,
      image: imageUrl,
      datePublished: post.date,
      author: {
        '@type': 'Organization',
        name: post.author || 'TechSoe Team',
        url: 'https://techsoe.com',
      },
      publisher: {
        '@type': 'Organization',
        name: 'TechSoe (Teknologi Inovasi Soedirman)',
        url: 'https://techsoe.com',
        logo: {
          '@type': 'ImageObject',
          url: 'https://techsoe.com/projects/logo.png',
        },
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': postUrl,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Beranda',
          item: 'https://techsoe.com',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Blog',
          item: 'https://techsoe.com/blog',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: post.category,
          item: `https://techsoe.com/blog?category=${encodeURIComponent(post.category)}`,
        },
        {
          '@type': 'ListItem',
          position: 4,
          name: post.title,
          item: postUrl,
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 pb-20 sm:pb-28 transition-colors">
      <ReadingProgress />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ── BREADCRUMB ROW (RESPONSIVE) ── */}
      <div className="pt-20 sm:pt-28 pb-3 sm:pb-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 overflow-x-auto whitespace-nowrap no-scrollbar py-0.5">
          <Link href="/" className="hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition-colors">
            Beranda
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <Link href="/blog" className="hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition-colors">
            Blog
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <Link
            href={`/blog?category=${encodeURIComponent(post.category)}`}
            className="hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition-colors shrink-0"
          >
            {post.category}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-[200px] sm:max-w-md">
            {post.title}
          </span>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════════
          TOP HERO SECTION (MOBILE REFINED: HOSTINGER BLOG STYLE)
          Left: Category Tags + Big Bold Title + Date/Read Time/Views + Author
          Right: Cover Illustration Card in soft rounded container
         ════════════════════════════════════════════════════════════════════════ */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-4 sm:pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
          
          {/* Left Column: Title & Meta */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            {/* Tag Pills */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-3 sm:mb-4">
              <Link
                href={`/blog?category=${encodeURIComponent(post.category)}`}
                className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                {post.category}
              </Link>
              {tags.slice(1, 3).map((tag) => (
                <Link
                  key={tag}
                  href={`/blog?category=${encodeURIComponent(tag)}`}
                  className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  {tag}
                </Link>
              ))}
            </div>

            {/* Main Article Title */}
            <h1 className="text-2xl sm:text-4xl lg:text-[2.75rem] font-black text-slate-900 dark:text-white tracking-tight leading-[1.25] sm:leading-[1.18] mb-3.5 sm:mb-5 break-words">
              {post.title}
            </h1>

            {/* Meta Row (Date / Read Time & Real-time View Counter) */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-3 sm:mb-4">
              <span>{post.date}</span>
              <span>/</span>
              <span>{post.readTime}</span>
              <span>/</span>
              {/* Real-time View Counter */}
              <ArticleViewCounter slug={post.slug} initialViews={currentViews} />
            </div>

            {/* Author Line */}
            <div className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
              By <span className="text-blue-600 dark:text-blue-400 font-bold">{post.author}</span>
            </div>
          </div>

          {/* Right Column: Hero Cover Image Container (Soft backdrop card) */}
          <div className="lg:col-span-5">
            <div className="relative w-full aspect-[16/10] sm:aspect-[16/11] rounded-2xl sm:rounded-3xl bg-blue-50/60 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-5 flex items-center justify-center overflow-hidden shadow-xs">
              <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                <Image
                  src={post.image || '/projects/blog_1.png'}
                  alt={post.title}
                  fill
                  unoptimized
                  className="object-cover"
                  priority
                />
              </div>
            </div>
          </div>

        </div>

        {/* ── ACTION DIVIDER ROW (Kembali link on Left, Share on Right - Mobile Compact) ── */}
        <div className="border-y border-slate-200/80 dark:border-slate-800 py-2.5 sm:py-3.5 mt-6 sm:mt-8 flex items-center justify-between gap-2">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Kembali</span>
          </Link>

          <ShareButtons url={postUrl} title={post.title} />
        </div>
      </header>

      {/* ════════════════════════════════════════════════════════════════════════
          ARTICLE READING BODY SECTION (MATCHES SCREENSHOTS 2, 3, 4)
          Left: Sticky Left Floating Table of Contents (Daftar Isi)
          Center: Comfortable Reading Column (~760px)
         ════════════════════════════════════════════════════════════════════════ */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6">
        <div className="flex flex-col lg:flex-row items-start gap-8 lg:gap-14">
          
          {/* ── STICKY LEFT TOC (SCREENSHOT 2) ── */}
          <TableOfContents markdown={post.content} variant="sticky" />

          {/* ── MAIN READING CONTENT (CENTER COLUMN) ── */}
          <div className="flex-1 max-w-[780px] min-w-0">
            
            {/* Mobile Collapsible TOC (Starts closed, tap to open) */}
            <TableOfContents markdown={post.content} variant="mobile" />

            {/* Reading Hint / Quick Summary Banner */}
            <div className="flex items-center justify-between pb-3 mb-5 sm:mb-6 border-b border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-1.5 font-medium truncate">
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">TechSoe Knowledge Hub &bull; Divalidasi oleh Tim Engineer</span>
              </div>
              <div className="hidden sm:block shrink-0 ml-2">
                <ShareButtons url={postUrl} title={post.title} />
              </div>
            </div>

            {/* Excerpt / Lead Paragraph */}
            {post.excerpt && (
              <p className="text-slate-700 dark:text-slate-300 text-[16.5px] sm:text-[19px] leading-[1.75] sm:leading-[1.8] mb-6 sm:mb-8 font-normal break-words">
                {post.excerpt}
              </p>
            )}

            {/* Article Content Renderer (Typography, Tables, Callouts, Baca Juga) */}
            <article>
              <ArticleRenderer content={post.content} articleMap={articleMap} />
            </article>

            {/* Bottom Article Tags */}
            <div className="mt-10 sm:mt-12 pt-5 sm:pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2.5 sm:space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Hash className="w-3.5 h-3.5 text-blue-500" />
                <span>Tag Terkait:</span>
              </div>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/blog?category=${encodeURIComponent(tag)}`}
                    className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 border border-slate-200/60 dark:border-slate-700 transition-colors"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            </div>

            {/* Bottom Share Bar */}
            <div className="mt-6 sm:mt-8 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Sukai artikel ini?
              </span>
              <ShareButtons url={postUrl} title={post.title} />
            </div>

            {/* Author Profile Box */}
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 mt-6 sm:mt-8 p-4 sm:p-6 bg-slate-50 dark:bg-slate-900/60 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-base sm:text-lg shrink-0 shadow-xs">
                {post.author?.charAt(0) || 'T'}
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  Ditulis oleh {post.author}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Spesialis pengembangan aplikasi web &amp; sistem digital di TechSoe Purwokerto. Berkomitmen menghadirkan wawasan teknologi yang aplikatif untuk pertumbuhan bisnis.
                </p>
              </div>
            </div>

            {/* Consultation CTA Banner (Mobile Friendly with full width button stack) */}
            <div className="mt-6 sm:mt-8 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white rounded-xl sm:rounded-2xl p-5 sm:p-8 text-center space-y-3 sm:space-y-3.5 border border-slate-800 shadow-sm">
              <h3 className="text-lg sm:text-2xl font-black tracking-tight">
                Konsultasikan Kebutuhan Website Anda
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
                Dapatkan konsultasi gratis dan rancangan estimasi biaya website profesional tanpa komitmen bersama tim engineer TechSoe Purwokerto.
              </p>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3">
                <a
                  href="https://wa.me/6285814174267?text=Halo%20TechSoe%2C%20saya%20tertarik%20konsultasi%20pembuatan%20website%20setelah%20membaca%20artikel%20blog."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-3d-base btn-3d-green w-full sm:w-auto min-h-[42px] px-6 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold tracking-wider flex items-center justify-center gap-2"
                >
                  <span>Konsultasi via WhatsApp</span>
                </a>
                <Link
                  href="/#portfolio"
                  className="btn-3d-base btn-3d-white w-full sm:w-auto min-h-[42px] px-6 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold tracking-wider flex items-center justify-center"
                >
                  <span>Lihat Portofolio</span>
                </Link>
              </div>
            </div>

            {/* Prev / Next Article Navigation Cards */}
            {(prevPost || nextPost) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-slate-200 dark:border-slate-800">
                {prevPost ? (
                  <Link
                    href={`/blog/${prevPost.slug}`}
                    className="group p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 transition-all bg-slate-50/50 dark:bg-slate-900/40"
                  >
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                      &larr; Artikel Sebelumnya
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                      {prevPost.title}
                    </p>
                  </Link>
                ) : (
                  <div />
                )}

                {nextPost ? (
                  <Link
                    href={`/blog/${nextPost.slug}`}
                    className="group p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 transition-all bg-slate-50/50 dark:bg-slate-900/40 text-right"
                  >
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                      Artikel Selanjutnya &rarr;
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                      {nextPost.title}
                    </p>
                  </Link>
                ) : (
                  <div />
                )}
              </div>
            )}

          </div>

        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            EXPLORE OUR OTHER ARTICLES (MOBILE REFINED: SCREENSHOT 5)
            Category filter pills + 2-Column Horizontal Cards Grid with Thumbnails
           ════════════════════════════════════════════════════════════════════════ */}
        <ExploreArticles
          articles={exploreArticles}
          currentSlug={post.slug}
        />

      </main>
    </div>
  );
}
