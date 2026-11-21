"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, List } from 'lucide-react';

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export function buildToc(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  const lines = markdown.split('\n');

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Detect markdown headings: ## or ###
    const hashMatch = trimmed.match(/^(#{2,3})\s+(.+)$/);
    if (hashMatch) {
      const level = hashMatch[1].length as 2 | 3;
      const text = hashMatch[2].replace(/\*\*/g, '').trim();
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
      if (id && text) {
        items.push({ id, text, level });
      }
      continue;
    }

    // Detect numbered bold titles like: **1. Judul Bagian** or **1. Menjangkau Pasar...**
    const boldMatch = trimmed.match(/^\*\*([0-9]+\.\s+[^*]+)\*\*$/);
    if (boldMatch) {
      const text = boldMatch[1].trim();
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
      if (id && text) {
        items.push({ id, text, level: 2 });
      }
    }
  }

  return items;
}

interface TableOfContentsProps {
  markdown: string;
  variant?: 'sticky' | 'mobile';
}

export default function TableOfContents({
  markdown,
  variant = 'sticky',
}: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string>('');
  // On mobile, collapse by default so the reader doesn't have to scroll past 10+ headings
  const [isOpen, setIsOpen] = useState<boolean>(variant !== 'mobile');
  const toc = useMemo(() => buildToc(markdown), [markdown]);

  useEffect(() => {
    if (toc.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Find visible section
        const visible = entries.find((e) => e.isIntersecting);
        if (visible?.target?.id) {
          setActiveId(visible.target.id);
        }
      },
      {
        rootMargin: '-10% 0px -65% 0px',
        threshold: 0,
      }
    );

    toc.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [toc]);

  if (toc.length < 2) return null;

  // ── MOBILE VARIANT (Compact Collapsible Accordion at Top) ──
  if (variant === 'mobile') {
    return (
      <div className="lg:hidden mb-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 overflow-hidden shadow-xs">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition-colors"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
            <List className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Daftar Isi Artikel</span>
            <span className="text-[11px] font-normal text-slate-400">({toc.length} Bagian)</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <span>{isOpen ? 'Tutup' : 'Lihat'}</span>
            {isOpen ? (
              <ChevronUp className="w-4 h-4 text-blue-600" />
            ) : (
              <ChevronDown className="w-4 h-4 text-blue-600" />
            )}
          </div>
        </button>

        {isOpen && (
          <nav className="px-4 pb-3.5 pt-1 space-y-0.5 border-t border-slate-200/80 dark:border-slate-800 max-h-72 overflow-y-auto">
            {toc.map((item) => {
              const isActive = activeId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setIsOpen(false)}
                  className={`
                    block py-1.5 text-sm transition-colors rounded-lg px-2
                    ${item.level === 3 ? 'pl-5 text-xs' : 'pl-2 text-[13.5px]'}
                    ${
                      isActive
                        ? 'text-blue-600 dark:text-blue-400 font-bold bg-blue-50/70 dark:bg-blue-950/40'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }
                  `}
                >
                  {item.text}
                </a>
              );
            })}
          </nav>
        )}
      </div>
    );
  }

  // ── DESKTOP STICKY VARIANT (Matches Hostinger Reference Screenshot 2) ──
  return (
    <aside className="hidden lg:block sticky top-28 self-start w-64 xl:w-72 shrink-0 pr-4 select-none">
      {/* Header with Collapsible Toggle */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between py-2 text-left cursor-pointer text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors group mb-2"
      >
        <span className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
          Daftar isi
        </span>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-400 group-hover:text-blue-600" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-blue-600" />
        )}
      </button>

      {/* Heading List with Active Indicator */}
      {isOpen && (
        <nav className="space-y-1 max-h-[calc(100vh-10rem)] overflow-y-auto pr-2 text-sm">
          {toc.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`
                  block py-1.5 transition-all text-[13.5px] leading-snug
                  ${item.level === 3 ? 'ml-3' : ''}
                  ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400 font-semibold pl-3 border-l-2 border-blue-600 dark:border-blue-400 bg-blue-50/50 dark:bg-blue-950/30 rounded-r-md'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 pl-3 border-l-2 border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                  }
                `}
              >
                {item.text}
              </a>
            );
          })}
        </nav>
      )}
    </aside>
  );
}
