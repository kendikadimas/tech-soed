"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Check, BookOpen, ArrowRight, ExternalLink, AlertCircle, Info } from 'lucide-react';
import { blogPosts } from '@/lib/blogData';

// ─────────────────────────────────────────────────────────────────────────────
// READING PROGRESS BAR
// ─────────────────────────────────────────────────────────────────────────────
export function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0);
    };
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <div className="fixed top-0 left-0 right-0 z-[200] h-1 bg-slate-200/80 dark:bg-slate-800">
      <div
        className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-100 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TYPES & DATA INTERFACES
// ─────────────────────────────────────────────────────────────────────────────
export interface ArticleRef {
  slug: string;
  title: string;
  category?: string;
  image?: string;
  excerpt?: string;
}

type CalloutType = 'warning' | 'info' | 'general';

type Block =
  | { type: 'h2'; text: string; id: string }
  | { type: 'h3'; text: string; id: string }
  | { type: 'h4'; text: string; id?: string }
  | { type: 'p'; inlines: Inline[]; isLead: boolean }
  | { type: 'ul'; items: Inline[][] }
  | { type: 'ol'; items: Inline[][] }
  | { type: 'callout'; calloutType: CalloutType; title?: string; lines: string[] }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'hr' }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'image'; src: string; alt: string }
  | { type: 'recommendation'; slug: string; customText?: string };

type Inline =
  | { kind: 'text'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'italic'; value: string }
  | { kind: 'bolditalic'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'blur'; value: string }
  | { kind: 'link'; href: string; label: string }
  | { kind: 'img'; src: string; alt: string };

function parseInlines(raw: string): Inline[] {
  const result: Inline[] = [];
  const re = /<span class=["']blur-name["']>([\s\S]*?)<\/span>|::blur\[(.*?)\]::|`([^`]+)`|!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*\*([^*]+)\*\*\*|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  let m;
  while ((m = re.exec(raw)) !== null) {
    if (m.index > last) {
      result.push({ kind: 'text', value: raw.slice(last, m.index) });
    }
    if (m[1] !== undefined) {
      result.push({ kind: 'blur', value: m[1] });
    } else if (m[2] !== undefined) {
      result.push({ kind: 'blur', value: m[2] });
    } else if (m[3] !== undefined) {
      result.push({ kind: 'code', value: m[3] });
    } else if (m[4] !== undefined) {
      result.push({ kind: 'img', src: m[5], alt: m[4] });
    } else if (m[6] !== undefined) {
      result.push({ kind: 'link', href: m[7], label: m[6] });
    } else if (m[8] !== undefined) {
      result.push({ kind: 'bolditalic', value: m[8] });
    } else if (m[9] !== undefined) {
      result.push({ kind: 'bold', value: m[9] });
    } else if (m[10] !== undefined) {
      result.push({ kind: 'italic', value: m[10] });
    }
    last = re.lastIndex;
  }
  if (last < raw.length) {
    result.push({ kind: 'text', value: raw.slice(last) });
  }
  return result;
}

function headingId(text: string): string {
  return text
    .replace(/\*\*/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

// ─────────────────────────────────────────────────────────────────────────────
// MARKDOWN PARSING ENGINE
// ─────────────────────────────────────────────────────────────────────────────
function parseMarkdown(md: string): Block[] {
  const lines = md.split('\n');
  const blocks: Block[] = [];
  let i = 0;
  let paraCount = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Inline Recommendation Directives
    const recDirective =
      trimmed.match(/^:::recommend\[([a-z0-9-]+)(?:\|([^\]]+))?\]:::?$/i) ||
      trimmed.match(/^\[(?:baca-juga|rekomendasi|recommend):([a-z0-9-]+)(?:\|([^\]]+))?\]$/i);
    if (recDirective) {
      blocks.push({
        type: 'recommendation',
        slug: recDirective[1].trim().toLowerCase(),
        customText: recDirective[2]?.trim(),
      });
      i++;
      continue;
    }

    // HTML recommendation directive: <div data-recommend="slug">...</div>
    const htmlRec = trimmed.match(/<div\s+data-recommend=["']([a-z0-9-]+)["'][^>]*>([\s\S]*?)<\/div>/i);
    if (htmlRec) {
      blocks.push({
        type: 'recommendation',
        slug: htmlRec[1].trim().toLowerCase(),
      });
      i++;
      continue;
    }

    // 2. Callout container blocks :::warning or :::important or :::note or :::penting
    const calloutMatch = trimmed.match(/^:::(warning|important|penting|perhatian|note|info)(?:\[(.*?)\])?$/i);
    if (calloutMatch) {
      const typeKey = calloutMatch[1].toLowerCase();
      const customTitle = calloutMatch[2];
      const calloutType: CalloutType =
        typeKey === 'note' || typeKey === 'info' ? 'info' : 'warning';
      i++;
      const calloutLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith(':::')) {
        calloutLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({
        type: 'callout',
        calloutType,
        title: customTitle || (calloutType === 'warning' ? 'Penting' : 'Catatan'),
        lines: calloutLines.filter((l) => l.trim().length > 0),
      });
      continue;
    }

    // 3. Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      i++;
      const code: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        code.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ type: 'code', lang, code: code.join('\n') });
      continue;
    }

    // 4. Headings (Markdown & Numbered Bold Headings)
    const h4m = trimmed.match(/^####\s+(.+)$/);
    const h3m = trimmed.match(/^###\s+(.+)$/);
    const h2m = trimmed.match(/^##\s+(.+)$/);
    const h1m = trimmed.match(/^#\s+(.+)$/);
    if (h1m) { blocks.push({ type: 'h2', text: h1m[1].replace(/\*\*/g, '').trim(), id: headingId(h1m[1]) }); i++; continue; }
    if (h2m) { blocks.push({ type: 'h2', text: h2m[1].replace(/\*\*/g, '').trim(), id: headingId(h2m[1]) }); i++; continue; }
    if (h3m) { blocks.push({ type: 'h3', text: h3m[1].replace(/\*\*/g, '').trim(), id: headingId(h3m[1]) }); i++; continue; }
    if (h4m) { blocks.push({ type: 'h4', text: h4m[1].replace(/\*\*/g, '').trim(), id: headingId(h4m[1]) }); i++; continue; }

    // Standalone numbered bold heading line, e.g. **1. Menjangkau Pasar yang Lebih Luas**
    const boldHeadingMatch = trimmed.match(/^\*\*([0-9]+\.\s+[^*]+)\*\*$/);
    if (boldHeadingMatch) {
      const hText = boldHeadingMatch[1].trim();
      blocks.push({ type: 'h2', text: hText, id: headingId(hText) });
      i++;
      continue;
    }

    // 5. Horizontal Rule
    if (/^(---|___|\*\*\*)$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // 6. Standalone image
    const imgm = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgm) {
      blocks.push({ type: 'image', alt: imgm[1], src: imgm[2] });
      i++;
      continue;
    }

    // 7. Blockquote & Alert Boxes
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2).trim());
        i++;
      }

      const firstLine = quoteLines[0] || '';
      const ghAlert = firstLine.match(/^\[!(WARNING|IMPORTANT|CAUTION|NOTE|TIP)\]/i);
      const prefixAlert =
        firstLine.match(/^\*\*(Penting|Perhatian|Warning|Peringatan):?\*\*\s*(.*)/i) ||
        firstLine.match(/^(!\s*Penting):?\s*(.*)/i);

      if (ghAlert) {
        const alertType = ghAlert[1].toUpperCase();
        const isWarn = alertType === 'WARNING' || alertType === 'IMPORTANT' || alertType === 'CAUTION';
        const bodyLines = quoteLines.slice(1);
        blocks.push({
          type: 'callout',
          calloutType: isWarn ? 'warning' : 'info',
          title: isWarn ? 'Penting' : 'Catatan',
          lines: bodyLines,
        });
        continue;
      }

      if (prefixAlert) {
        const title = 'Penting';
        const restOfFirst = prefixAlert[2]?.trim();
        const bodyLines = restOfFirst ? [restOfFirst, ...quoteLines.slice(1)] : quoteLines.slice(1);
        blocks.push({
          type: 'callout',
          calloutType: 'warning',
          title,
          lines: bodyLines,
        });
        continue;
      }

      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // 8. Markdown Table detection
    const isSepRow = (l: string) => /^[|\s\-:=]+$/.test(l.trim()) && /\-{2,}/.test(l);
    const isTableRow = (l: string) => {
      const t = l.trim();
      return (
        t.includes('|') &&
        !t.startsWith('>') &&
        !t.startsWith('#') &&
        !t.startsWith('!') &&
        !/^\s*[-*+]\s/.test(t) &&
        !/^\s*\d+\.\s/.test(t)
      );
    };

    const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
    if (isTableRow(raw) && (isSepRow(nextLine) || isTableRow(nextLine))) {
      const tableLines: string[] = [];
      while (i < lines.length && (isTableRow(lines[i]) || isSepRow(lines[i]))) {
        tableLines.push(lines[i].trim());
        i++;
      }

      const parseRow = (row: string): string[] => {
        if (row.startsWith('|') && row.endsWith('|')) {
          return row.split('|').slice(1, -1).map((c) => c.trim()).filter((c) => c.length > 0);
        }
        if (row.startsWith('|')) {
          return row.split('|').slice(1).map((c) => c.trim()).filter((c) => c.length > 0);
        }
        return row.split('|').map((c) => c.trim()).filter((c) => c.length > 0);
      };

      const nonSepLines = tableLines.filter((l) => !isSepRow(l));
      if (nonSepLines.length >= 1) {
        const hasSep = tableLines.some((l) => isSepRow(l));
        const sepIdx = tableLines.findIndex((l) => isSepRow(l));
        const headerRow = hasSep && sepIdx > 0 ? tableLines[sepIdx - 1] : tableLines[0];
        const headers = parseRow(headerRow);
        const dataRows = tableLines.filter((l) => !isSepRow(l) && l !== headerRow).map(parseRow);
        blocks.push({ type: 'table', headers, rows: dataRows });
        continue;
      }
    }

    // 9. Unordered list
    if (/^\s*[-*+]\s+/.test(raw)) {
      const items: Inline[][] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const itemText = lines[i].trim().replace(/^[-*+]\s+/, '');
        items.push(parseInlines(itemText));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // 10. Ordered list
    if (/^\s*\d+\.\s+/.test(raw)) {
      const items: Inline[][] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push(parseInlines(itemText));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // 11. Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,6}\s+|>\s+|\s*[-*+]\s+|\s*\d+\.\s+|---|```|\*\*\*|___|:::|\[(?:baca-juga|rekomendasi|recommend):)/.test(
        lines[i].trim()
      )
    ) {
      const l = lines[i];
      if (/^\*?\*?(excerpt|meta description|ringkasan singkat)\*?\*?\s*[:/]/i.test(l.trim())) {
        i++;
        continue;
      }
      if (/^\*\*([0-9]+\.\s+[^*]+)\*\*$/.test(l.trim())) {
        break;
      }
      paraLines.push(l);
      i++;
    }

    if (paraLines.length > 0) {
      const text = paraLines.join('\n');
      paraCount++;
      blocks.push({ type: 'p', inlines: parseInlines(text), isLead: paraCount === 1 });
    }
  }

  return blocks;
}

// ─────────────────────────────────────────────────────────────────────────────
// INLINE RENDERER
// ─────────────────────────────────────────────────────────────────────────────
function InlineContent({ inlines }: { inlines: Inline[] }) {
  return (
    <>
      {inlines.map((node, idx) => {
        switch (node.kind) {
          case 'text':
            return <span key={idx}>{node.value}</span>;
          case 'bold':
            return (
              <strong key={idx} className="font-bold text-slate-900 dark:text-white">
                {node.value}
              </strong>
            );
          case 'italic':
            return (
              <em key={idx} className="italic text-slate-800 dark:text-slate-200">
                {node.value}
              </em>
            );
          case 'bolditalic':
            return (
              <strong key={idx} className="font-bold italic text-slate-900 dark:text-white">
                {node.value}
              </strong>
            );
          case 'code':
            return (
              <code
                key={idx}
                className="bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-300 rounded px-1.5 py-0.5 text-[0.88em] font-mono border border-slate-200 dark:border-slate-700 break-all"
              >
                {node.value}
              </code>
            );
          case 'blur':
            return (
              <span
                key={idx}
                className="blur-name font-bold text-slate-800 dark:text-slate-200 cursor-default"
                title="Informasi disamarkan untuk privasi"
              >
                {node.value}
              </span>
            );
          case 'link': {
            const isInternal = node.href.startsWith('/') || node.href.includes('techsoe.com');
            if (isInternal) {
              const internalPath = node.href.replace(/https?:\/\/(www\.)?techsoe\.com/, '') || '/';
              return (
                <Link
                  key={idx}
                  href={internalPath}
                  className="font-semibold text-blue-600 dark:text-blue-400 underline underline-offset-4 decoration-blue-300 dark:decoration-blue-700 hover:decoration-blue-600 dark:hover:decoration-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors break-words"
                >
                  {node.label}
                </Link>
              );
            }
            return (
              <a
                key={idx}
                href={node.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-600 dark:text-blue-400 underline underline-offset-4 decoration-blue-300 dark:decoration-blue-700 hover:decoration-blue-600 dark:hover:decoration-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors inline-flex items-center gap-0.5 break-words"
              >
                <span>{node.label}</span>
                <ExternalLink className="w-3 h-3 inline-block shrink-0 opacity-70 ml-0.5" />
              </a>
            );
          }
          case 'img':
            // eslint-disable-next-line @next/next/no-img-element
            return <img key={idx} src={node.src} alt={node.alt} className="inline max-w-full rounded-xl my-2" />;
        }
      })}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// INLINE RECOMMENDATION CARD COMPONENT ("Baca Juga")
// ─────────────────────────────────────────────────────────────────────────────
function InlineRecommendationCard({
  slug,
  customText,
  articleMap,
}: {
  slug: string;
  customText?: string;
  articleMap?: Record<string, ArticleRef>;
}) {
  const normalizedSlug = slug.toLowerCase();
  const article =
    articleMap?.[normalizedSlug] ||
    blogPosts.find((p) => p.slug.toLowerCase() === normalizedSlug) ||
    (articleMap ? Object.values(articleMap).find((p) => p.slug.toLowerCase() === normalizedSlug) : undefined);

  if (!article) {
    return null;
  }

  const title = article.title;
  const image = article.image || '/projects/blog_1.png';
  const category = article.category || 'Artikel Pilihan';
  const excerpt = customText || article.excerpt || 'Pelajari pembahasan mendalam dan panduan praktis selengkapnya.';

  return (
    <div className="my-6 sm:my-8 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:shadow-md hover:border-blue-400 dark:hover:border-blue-500 transition-all overflow-hidden group">
      <Link href={`/blog/${article.slug}`} className="flex flex-col sm:flex-row items-stretch gap-3.5 sm:gap-4 p-3.5 sm:p-5">
        {/* Thumbnail */}
        <div className="relative w-full sm:w-44 h-36 sm:h-28 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-100 dark:border-slate-800">
          <Image
            src={image}
            alt={title}
            fill
            unoptimized
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                <BookOpen className="w-3 h-3" />
                Baca Juga
              </span>
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 truncate">
                {category}
              </span>
            </div>
            <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
              {title}
            </h4>
            {excerpt && (
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                {excerpt}
              </p>
            )}
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:gap-2 transition-all">
              <span>Baca Selengkapnya</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              TechSoe Blog
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BLOCK RENDERER
// ─────────────────────────────────────────────────────────────────────────────
function BlockRenderer({
  block,
  articleMap,
}: {
  block: Block;
  articleMap?: Record<string, ArticleRef>;
}) {
  switch (block.type) {
    case 'recommendation':
      return (
        <InlineRecommendationCard
          slug={block.slug}
          customText={block.customText}
          articleMap={articleMap}
        />
      );

    case 'callout': {
      // Matches Screenshot 4: Soft warm amber card for Penting
      const isWarn = block.calloutType === 'warning';
      return (
        <div
          className={`my-6 sm:my-8 rounded-xl sm:rounded-2xl p-4 sm:p-6 ${
            isWarn
              ? 'bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800/50'
              : 'bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-800/50'
          }`}
        >
          {/* Header row with Icon + Title (Matches Screenshot 4: ! Penting) */}
          <div className="flex items-center gap-2.5 mb-2">
            {isWarn ? (
              <div className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                !
              </div>
            ) : (
              <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            )}
            <h4
              className={`font-bold text-sm sm:text-base ${
                isWarn ? 'text-slate-900 dark:text-amber-100' : 'text-blue-900 dark:text-blue-100'
              }`}
            >
              {block.title || (isWarn ? 'Penting' : 'Catatan')}
            </h4>
          </div>

          {/* Body Content */}
          <div className="space-y-2 text-slate-800 dark:text-slate-200 text-[14.5px] sm:text-base leading-relaxed break-words">
            {block.lines.map((line, idx) => (
              <p key={idx}>
                <InlineContent inlines={parseInlines(line)} />
              </p>
            ))}
          </div>
        </div>
      );
    }

    case 'h2':
      return (
        <h2
          id={block.id}
          className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-8 sm:mt-12 mb-3 sm:mb-4 scroll-mt-24 sm:scroll-mt-28 tracking-tight leading-snug break-words"
        >
          {block.text}
        </h2>
      );

    case 'h3':
      return (
        <h3
          id={block.id}
          className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-6 sm:mt-8 mb-2.5 sm:mb-3 scroll-mt-24 break-words"
        >
          {block.text}
        </h3>
      );

    case 'h4':
      return (
        <h4 id={block.id} className="text-base font-bold text-slate-900 dark:text-slate-100 mt-5 mb-2 scroll-mt-24 break-words">
          {block.text}
        </h4>
      );

    case 'p':
      return (
        <p className="text-slate-800 dark:text-slate-200 text-[16px] sm:text-[18px] leading-[1.8] sm:leading-[1.85] mb-5 sm:mb-6 font-normal break-words">
          <InlineContent inlines={block.inlines} />
        </p>
      );

    case 'ul':
      return (
        <ul className="my-5 sm:my-6 space-y-2.5 sm:space-y-3 pl-1 sm:pl-2">
          {block.items.map((item, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 sm:gap-3 text-slate-800 dark:text-slate-200 text-[15.5px] sm:text-[17.5px] leading-[1.75] sm:leading-[1.8] break-words"
            >
              <span className="mt-2 shrink-0 w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              <span>
                <InlineContent inlines={item} />
              </span>
            </li>
          ))}
        </ul>
      );

    case 'ol':
      return (
        <ol className="my-5 sm:my-6 space-y-3 sm:space-y-3.5 pl-1 sm:pl-2">
          {block.items.map((item, i) => (
            <li
              key={i}
              className="flex items-start gap-3 sm:gap-3.5 text-slate-800 dark:text-slate-200 text-[15.5px] sm:text-[17.5px] leading-[1.75] sm:leading-[1.8] break-words"
            >
              <span className="mt-0.5 shrink-0 w-5 h-5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-xs font-bold">
                {i + 1}
              </span>
              <span>
                <InlineContent inlines={item} />
              </span>
            </li>
          ))}
        </ol>
      );

    case 'blockquote':
      return (
        <div className="my-6 sm:my-8 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-900/60 border-l-4 border-blue-600 dark:border-blue-500 p-4 sm:p-6">
          <div className="space-y-2 text-slate-700 dark:text-slate-300 text-[15px] sm:text-[16.5px] leading-relaxed italic break-words">
            {block.lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </div>
      );

    case 'code':
      return (
        <div className="my-6 sm:my-7 rounded-xl sm:rounded-2xl overflow-hidden border border-slate-800 shadow-sm">
          {block.lang && (
            <div className="px-4 py-2 sm:px-5 sm:py-2.5 bg-slate-800 text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {block.lang}
            </div>
          )}
          <pre className="bg-slate-950 text-slate-100 p-3.5 sm:p-5 overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed">
            <code>{block.code}</code>
          </pre>
        </div>
      );

    case 'hr':
      return <hr className="my-8 sm:my-10 border-slate-200 dark:border-slate-800" />;

    case 'image':
      return (
        <figure className="my-8 sm:my-10 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={block.src}
            alt={block.alt}
            className="mx-auto max-w-full rounded-xl sm:rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800"
          />
          {block.alt && (
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400 italic">
              {block.alt}
            </figcaption>
          )}
        </figure>
      );

    // Matches Screenshot 3: Comparison Table with rounded container, soft header, bold first col, mobile scroll hint
    case 'table':
      return (
        <div className="my-6 sm:my-8 rounded-xl sm:rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
          {/* Mobile swipe helper banner */}
          <div className="sm:hidden px-3.5 py-1.5 bg-slate-50 dark:bg-slate-850 border-b border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Tabel Komparasi</span>
            <span className="text-blue-600 dark:text-blue-400 font-semibold">Geser ke kanan &rarr;</span>
          </div>

          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full border-collapse text-left min-w-[480px] sm:min-w-0">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-slate-800/80">
                  {block.headers.map((h, i) => (
                    <th
                      key={i}
                      className="px-4 py-3 sm:px-6 sm:py-4 text-xs sm:text-sm font-bold text-slate-900 dark:text-white first:w-1/3 sm:first:w-1/3 whitespace-nowrap sm:whitespace-normal"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, ri) => (
                  <tr
                    key={ri}
                    className={`border-t border-slate-200/70 dark:border-slate-800/70 ${
                      ri % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-[#F8FAFC] dark:bg-slate-850/40'
                    }`}
                  >
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`px-4 py-3 sm:px-6 sm:py-4 text-xs sm:text-sm leading-relaxed ${
                          ci === 0
                            ? 'font-bold text-slate-950 dark:text-white min-w-[125px] sm:min-w-0'
                            : 'text-slate-700 dark:text-slate-300 min-w-[140px] sm:min-w-0'
                        }`}
                      >
                        <InlineContent inlines={parseInlines(cell)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );

    default:
      return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN EXPORT: ArticleRenderer
// ─────────────────────────────────────────────────────────────────────────────
export default function ArticleRenderer({
  content,
  articleMap,
}: {
  content: string;
  articleMap?: Record<string, ArticleRef>;
}) {
  const blocks = useMemo(() => parseMarkdown(content), [content]);

  return (
    <div className="article-body">
      {blocks.map((block, idx) => (
        <BlockRenderer key={idx} block={block} articleMap={articleMap} />
      ))}
    </div>
  );
}
