"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Code,
  Image as ImageIcon,
  Link as LinkIcon,
  Table as TableIcon,
  Minus,
  Undo,
  Redo,
  Upload,
  Eye,
  Columns,
  FileText,
  Check,
  Sparkles,
  Loader2,
  Trash2,
  BookOpen,
  Search,
  X,
  ExternalLink,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { createClient } from '@/lib/supabase/client';
import { fetchAllExistingArticles, ExistingArticleRef } from '@/lib/articleDuplicateChecker';

interface WordRibbonEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}

// Convert HTML from contentEditable to clean Markdown for database storage
export function htmlToMarkdown(html: string): string {
  if (!html || html === '<p><br></p>' || html === '<br>') return '';

  if (typeof window === 'undefined') return html;

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  function nodeToMd(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const children = Array.from(el.childNodes).map(nodeToMd).join('');

    switch (tag) {
      case 'strong':
      case 'b':
        return children.trim() ? `**${children}**` : '';
      case 'em':
      case 'i':
        return children.trim() ? `*${children}*` : '';
      case 'u':
        return `<u>${children}</u>`;
      case 's':
      case 'strike':
      case 'del':
        return `~~${children}~~`;
      case 'h1':
        return `\n\n# ${children.trim()}\n\n`;
      case 'h2':
        return `\n\n## ${children.trim()}\n\n`;
      case 'h3':
        return `\n\n### ${children.trim()}\n\n`;
      case 'h4':
        return `\n\n#### ${children.trim()}\n\n`;
      case 'p':
        return `\n\n${children.trim()}\n\n`;
      case 'blockquote':
        return `\n\n> ${children.trim().replace(/\n/g, '\n> ')}\n\n`;
      case 'ul':
        return `\n\n${children.trim()}\n\n`;
      case 'ol':
        return `\n\n${children.trim()}\n\n`;
      case 'li': {
        const parentTag = el.parentElement?.tagName.toLowerCase();
        if (parentTag === 'ol') {
          const index = Array.from(el.parentElement?.children || []).indexOf(el) + 1;
          return `${index}. ${children.trim()}\n`;
        }
        return `- ${children.trim()}\n`;
      }
      case 'a': {
        const href = el.getAttribute('href') || '';
        return `[${children || href}](${href})`;
      }
      case 'img': {
        const src = el.getAttribute('src') || '';
        const alt = el.getAttribute('alt') || 'Gambar';
        return `\n\n![${alt}](${src})\n\n`;
      }
      case 'hr':
        return `\n\n---\n\n`;
      case 'code':
        if (el.parentElement?.tagName.toLowerCase() === 'pre') {
          return children;
        }
        return `\`${children}\``;
      case 'pre':
        return `\n\n\`\`\`\n${children.trim()}\n\`\`\`\n\n`;
      case 'br':
        return `\n`;
      case 'table':
        return `\n\n${el.outerHTML}\n\n`;
      case 'div': {
        const recommendSlug = el.getAttribute('data-recommend');
        if (recommendSlug) {
          return `\n\n:::recommend[${recommendSlug}]:::\n\n`;
        }
        return `\n${children}\n`;
      }
      default:
        return children;
    }
  }

  const rawMd = Array.from(doc.body.childNodes).map(nodeToMd).join('');
  return rawMd.replace(/\n{3,}/g, '\n\n').trim();
}

// Convert Markdown to HTML for initial contentEditable population
export function markdownToHtml(md: string): string {
  if (!md) return '<p><br></p>';

  function inlineFmt(text: string): string {
    return text
      .replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;color:#e11d48;padding:2px 4px;border-radius:4px;font-family:monospace;font-size:0.9em;">$1</code>')
      .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/<u>(.*?)<\/u>/g, '<u>$1</u>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" style="color:#2563eb;text-decoration:underline;font-weight:600;">$1</a>');
  }

  const lines = md.split('\n');
  const outputParts: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Recommend directive
    const recMatch = trimmed.match(/^:::recommend\[([a-z0-9-]+)(?:\|([^\]]+))?\]:::?$/i) ||
      trimmed.match(/^\[(?:baca-juga|rekomendasi|recommend):([a-z0-9-]+)(?:\|([^\]]+))?\]$/i);
    if (recMatch) {
      const slug = recMatch[1];
      outputParts.push(
        `<div data-recommend="${slug}" contenteditable="false" style="border:1.5px solid #cbd5e1;background:#f8fafc;padding:12px 16px;border-radius:12px;margin:16px 0;user-select:none;display:flex;align-items:center;gap:12px;"><span style="background:#eff6ff;color:#1d4ed8;font-size:11px;font-weight:bold;padding:2px 8px;border-radius:6px;border:1px solid #bfdbfe;">BACA JUGA</span><strong style="color:#0f172a;font-size:13px;">${slug}</strong></div><p><br></p>`
      );
      i++;
      continue;
    }

    // Code block
    if (trimmed.startsWith('```')) {
      i++;
      const codeLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      const escaped = codeLines.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      outputParts.push(`<pre style="background:#0f172a;color:#f8fafc;padding:16px;border-radius:8px;font-family:monospace;font-size:13px;overflow-x:auto;"><code>${escaped}</code></pre>`);
      continue;
    }

    // Standalone Image
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      outputParts.push(`<p><img src="${imgMatch[2]}" alt="${imgMatch[1]}" style="max-width:100%;border-radius:12px;margin:16px 0;box-shadow:0 10px 25px -5px rgba(0,0,0,0.1);" /></p>`);
      i++;
      continue;
    }

    // H1
    const h1 = trimmed.match(/^# (.+)$/);
    if (h1) { outputParts.push(`<h1 style="font-size:1.875rem;font-weight:800;margin:1.2em 0 0.5em 0;color:#0f172a;">${inlineFmt(h1[1])}</h1>`); i++; continue; }

    // H2
    const h2 = trimmed.match(/^## (.+)$/);
    if (h2) { outputParts.push(`<h2 style="font-size:1.5rem;font-weight:700;margin:1.1em 0 0.4em 0;color:#1e293b;">${inlineFmt(h2[1])}</h2>`); i++; continue; }

    // H3
    const h3 = trimmed.match(/^### (.+)$/);
    if (h3) { outputParts.push(`<h3 style="font-size:1.25rem;font-weight:700;margin:1em 0 0.4em 0;color:#334155;">${inlineFmt(h3[1])}</h3>`); i++; continue; }

    // H4
    const h4 = trimmed.match(/^#### (.+)$/);
    if (h4) { outputParts.push(`<h4 style="font-size:1.1rem;font-weight:700;margin:1em 0 0.4em 0;">${inlineFmt(h4[1])}</h4>`); i++; continue; }

    // Horizontal Rule
    if (/^(---|\*\*\*|___)$/.test(trimmed)) {
      outputParts.push('<hr style="margin:24px 0;border:none;border-top:2px solid #e2e8f0;" />');
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      const inner = quoteLines.map(inlineFmt).join('<br>');
      outputParts.push(`<blockquote style="border-left:4px solid #2563eb;padding:8px 16px;margin:16px 0;font-style:italic;background:rgba(37,99,235,0.06);border-radius:0 8px 8px 0;">${inner}</blockquote>`);
      continue;
    }

    // Unordered List
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const itemText = lines[i].trim().replace(/^[-*+]\s+/, '');
        items.push(`<li style="margin:4px 0 4px 20px;list-style-type:disc;">${inlineFmt(itemText)}</li>`);
        i++;
      }
      outputParts.push(`<ul style="margin:12px 0;padding-left:8px;">${items.join('')}</ul>`);
      continue;
    }

    // Ordered List
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push(`<li style="margin:4px 0 4px 20px;list-style-type:decimal;">${inlineFmt(itemText)}</li>`);
        i++;
      }
      outputParts.push(`<ol style="margin:12px 0;padding-left:8px;">${items.join('')}</ol>`);
      continue;
    }

    // Regular paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,6}\s+|> |\s*[-*+]\s|\s*\d+\.\s|---|```|\*\*\*|___|:::recommend|\[(?:baca-juga|rekomendasi|recommend):)/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      const inner = paraLines.map(inlineFmt).join('<br>');
      outputParts.push(`<p style="margin-bottom:1em;line-height:1.75;">${inner}</p>`);
    }
  }

  return outputParts.join('') || '<p><br></p>';
}

export default function WordRibbonEditor({
  value,
  onChange,
  placeholder = "Ketik teks dokumen artikel di sini...",
}: WordRibbonEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  // Active Ribbon Tab: 'beranda' | 'sisipkan' | 'tampilan'
  const [activeRibbonTab, setActiveRibbonTab] = useState<'beranda' | 'sisipkan' | 'tampilan'>('beranda');

  // View Mode: 'word' | 'split' | 'preview'
  const [viewMode, setViewMode] = useState<'word' | 'split' | 'preview'>('word');

  // Paper Theme: 'light' | 'dark'
  const [paperTheme, setPaperTheme] = useState<'light' | 'dark'>('light');

  // Image Upload State
  const [uploadingImage, setUploadingImage] = useState(false);

  // Existing articles for internal linking and recommendations
  const [existingArticles, setExistingArticles] = useState<ExistingArticleRef[]>([]);

  // Link Modal State
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkTab, setLinkTab] = useState<'internal' | 'external'>('internal');
  const [linkSearch, setLinkSearch] = useState('');
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  // Inline Recommendation Modal State
  const [showRecommendModal, setShowRecommendModal] = useState(false);
  const [recommendSearch, setRecommendSearch] = useState('');

  // Fetch articles on mount
  useEffect(() => {
    let isMounted = true;
    fetchAllExistingArticles().then((list) => {
      if (isMounted) setExistingArticles(list);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Synchronize initial value to contentEditable
  const isInternalChangeRef = useRef(false);

  useEffect(() => {
    if (editorRef.current && !isInternalChangeRef.current) {
      const html = markdownToHtml(value);
      if (editorRef.current.innerHTML !== html) {
        editorRef.current.innerHTML = html;
      }
    }
    isInternalChangeRef.current = false;
  }, [value]);

  const handleEditorInput = () => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    const md = htmlToMarkdown(html);
    isInternalChangeRef.current = true;
    onChange(md);
  };

  const executeCommand = (command: string, arg: string | undefined = undefined) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, arg);
    handleEditorInput();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        executeCommand('bold');
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        executeCommand('italic');
      } else if (e.key === 'u' || e.key === 'U') {
        e.preventDefault();
        executeCommand('underline');
      }
    }
  };

  const setHeading = (tag: 'h1' | 'h2' | 'h3' | 'p') => {
    executeCommand('formatBlock', `<${tag}>`);
  };

  const insertTable = () => {
    const tableHtml = `
      <table style="width:100%;border-collapse:collapse;margin:16px 0;border:1px solid #cbd5e1;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="border:1px solid #cbd5e1;padding:8px 12px;font-weight:bold;text-align:left;">Kolom 1</th>
            <th style="border:1px solid #cbd5e1;padding:8px 12px;font-weight:bold;text-align:left;">Kolom 2</th>
            <th style="border:1px solid #cbd5e1;padding:8px 12px;font-weight:bold;text-align:left;">Kolom 3</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #cbd5e1;padding:8px 12px;">Data A1</td>
            <td style="border:1px solid #cbd5e1;padding:8px 12px;">Data B1</td>
            <td style="border:1px solid #cbd5e1;padding:8px 12px;">Keterangan</td>
          </tr>
        </tbody>
      </table>
      <p><br></p>
    `;
    executeCommand('insertHTML', tableHtml);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
      const filePath = `articles/content/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('techsoe-media')
        .upload(filePath, file, { cacheControl: '3600', upsert: true });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from('techsoe-media')
        .getPublicUrl(filePath);

      const imgHtml = `<p><img src="${publicUrlData.publicUrl}" alt="${file.name.replace(/\.[^/.]+$/, '')}" style="max-width:100%;border-radius:12px;margin:16px 0;box-shadow:0 10px 25px -5px rgba(0,0,0,0.1);" /></p><p><br></p>`;
      executeCommand('insertHTML', imgHtml);
    } catch (err: any) {
      alert('Gagal upload gambar: ' + (err.message || 'Error storage'));
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Open Link Modal with pre-filled selection if any
  const openLinkModal = () => {
    if (typeof window !== 'undefined') {
      const sel = window.getSelection()?.toString().trim();
      if (sel) {
        setLinkText(sel);
      }
    }
    setShowLinkModal(true);
  };

  // Insert Link Modal Submit
  const handleInsertLinkSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!linkUrl) return;
    const text = linkText.trim() || linkUrl.trim();
    const linkHtml = `<a href="${linkUrl.trim()}" style="color:#2563eb;text-decoration:underline;font-weight:600;">${text}</a> `;
    executeCommand('insertHTML', linkHtml);
    setShowLinkModal(false);
    setLinkText('');
    setLinkUrl('');
    setLinkSearch('');
  };

  // Insert Article Recommendation ("Baca Juga")
  const handleInsertRecommendation = (article: ExistingArticleRef) => {
    if (!article.slug) return;
    const recHtml = `<div data-recommend="${article.slug}" contenteditable="false" style="border:1.5px solid #cbd5e1;background:#f8fafc;padding:12px 16px;border-radius:12px;margin:16px 0;user-select:none;display:flex;align-items:center;gap:12px;"><span style="background:#eff6ff;color:#1d4ed8;font-size:11px;font-weight:bold;padding:2px 8px;border-radius:6px;border:1px solid #bfdbfe;">BACA JUGA</span><strong style="color:#0f172a;font-size:13px;">${article.title}</strong></div><p><br></p>`;
    executeCommand('insertHTML', recHtml);
    setShowRecommendModal(false);
    setRecommendSearch('');
  };

  // Filtered articles for internal link modal
  const filteredInternalArticles = existingArticles.filter((art) => {
    if (!linkSearch.trim()) return true;
    const q = linkSearch.toLowerCase();
    return (
      art.title.toLowerCase().includes(q) ||
      (art.category && art.category.toLowerCase().includes(q)) ||
      (art.slug && art.slug.toLowerCase().includes(q))
    );
  });

  // Filtered articles for recommendation modal
  const filteredRecommendArticles = existingArticles.filter((art) => {
    if (!recommendSearch.trim()) return true;
    const q = recommendSearch.toLowerCase();
    return (
      art.title.toLowerCase().includes(q) ||
      (art.category && art.category.toLowerCase().includes(q))
    );
  });

  const wordsCount = value.trim() ? value.trim().split(/\s+/).length : 0;
  const charsCount = value.length;
  const readTimeEstimate = Math.max(1, Math.ceil(wordsCount / 200));

  return (
    <div className="w-full rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white text-slate-800 flex flex-col font-sans transition-all">
      {/* ================= 1. MICROSOFT WORD TITLE BAR & RIBBON TABS ================= */}
      <div className="bg-[#f8fafc] border-b border-slate-200 px-3 sm:px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 select-none overflow-x-auto">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-[#2b579a] flex items-center justify-center font-bold text-white text-xs shadow-sm shrink-0">
            W
          </div>
          <span className="text-xs font-bold text-slate-800 shrink-0">
            Word Editor (TechSoe CMS)
          </span>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveRibbonTab('beranda')}
            className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeRibbonTab === 'beranda'
                ? 'bg-[#2b579a] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
          >
            Beranda
          </button>

          <button
            type="button"
            onClick={() => setActiveRibbonTab('sisipkan')}
            className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeRibbonTab === 'sisipkan'
                ? 'bg-[#2b579a] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
          >
            Sisipkan (Link &amp; Baca Juga)
          </button>

          <button
            type="button"
            onClick={() => setActiveRibbonTab('tampilan')}
            className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeRibbonTab === 'tampilan'
                ? 'bg-[#2b579a] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
          >
            Tampilan
          </button>
        </div>

        <div className="flex items-center gap-1 bg-slate-200/80 p-0.5 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('word')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
              viewMode === 'word' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3 h-3" /> Lembar Word
          </button>

          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
              viewMode === 'split' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns className="w-3 h-3" /> Split View
          </button>

          <button
            type="button"
            onClick={() => setViewMode('preview')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
              viewMode === 'preview' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="w-3 h-3" /> Pratinjau
          </button>
        </div>
      </div>

      {/* ================= 2. TOOLBAR RIBBON ================= */}
      <div className="bg-[#f1f5f9] border-b border-slate-200 p-2.5 flex flex-wrap items-center gap-3 select-none text-xs">
        {/* --- TAB: BERANDA --- */}
        {activeRibbonTab === 'beranda' && (
          <div className="flex flex-wrap items-center gap-3 w-full">
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => executeCommand('undo')}
                className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer transition"
                title="Batalkan (Undo Ctrl+Z)"
              >
                <Undo className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => executeCommand('redo')}
                className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer transition"
                title="Ulangi (Redo Ctrl+Y)"
              >
                <Redo className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => executeCommand('bold')}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-100 font-bold text-slate-800 cursor-pointer transition text-sm active:bg-blue-50"
                title="Tebal (Ctrl+B)"
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => executeCommand('italic')}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-100 italic text-slate-800 cursor-pointer transition text-sm active:bg-blue-50"
                title="Miring (Ctrl+I)"
              >
                <Italic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => executeCommand('underline')}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-100 underline text-slate-800 cursor-pointer transition text-sm active:bg-blue-50"
                title="Garis Bawah (Ctrl+U)"
              >
                <Underline className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => executeCommand('strikeThrough')}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-100 text-slate-700 cursor-pointer transition active:bg-blue-50"
                title="Coretan"
              >
                <Strikethrough className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => executeCommand('removeFormat')}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-rose-50 text-rose-600 cursor-pointer transition text-xs"
                title="Hapus Format"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => executeCommand('insertUnorderedList')}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-100 text-slate-700 cursor-pointer transition active:bg-blue-50"
                title="Daftar Butir (Bullet)"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => executeCommand('insertOrderedList')}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-100 text-slate-700 cursor-pointer transition active:bg-blue-50"
                title="Daftar Bernomor (Numbered)"
              >
                <ListOrdered className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => executeCommand('formatBlock', '<blockquote>')}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-100 text-amber-600 cursor-pointer transition"
                title="Kutipan (Blockquote)"
              >
                <Quote className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => setHeading('p')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 cursor-pointer transition"
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => setHeading('h2')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-blue-700 text-xs font-bold border border-slate-200 cursor-pointer transition"
              >
                Judul H2
              </button>
              <button
                type="button"
                onClick={() => setHeading('h3')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-emerald-700 text-xs font-semibold border border-slate-200 cursor-pointer transition"
              >
                Sub-Judul H3
              </button>
            </div>
          </div>
        )}

        {/* --- TAB: SISIPKAN --- */}
        {activeRibbonTab === 'sisipkan' && (
          <div className="flex flex-wrap items-center gap-3 w-full">
            {/* Insert Link Button */}
            <button
              type="button"
              onClick={openLinkModal}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 shadow-xs cursor-pointer font-bold transition"
            >
              <LinkIcon className="w-4 h-4 text-blue-600" />
              <span>Sisipkan Link / Tautan</span>
            </button>

            {/* Insert Article Recommendation ("Baca Juga") */}
            <button
              type="button"
              onClick={() => setShowRecommendModal(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 shadow-xs cursor-pointer font-bold transition"
            >
              <BookOpen className="w-4 h-4 text-blue-600" />
              <span>Sisipkan Rekomendasi Artikel ("Baca Juga")</span>
            </button>

            {/* Insert Image */}
            <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-xs cursor-pointer font-semibold transition">
              {uploadingImage ? (
                <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
              ) : (
                <ImageIcon className="w-4 h-4 text-emerald-600" />
              )}
              <span>{uploadingImage ? 'Mengupload...' : 'Sisipkan Gambar'}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={uploadingImage}
                className="hidden"
              />
            </label>

            {/* Insert Table */}
            <button
              type="button"
              onClick={insertTable}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-xs cursor-pointer font-semibold transition"
            >
              <TableIcon className="w-4 h-4 text-purple-600" />
              <span>Tabel</span>
            </button>

            {/* Insert Divider */}
            <button
              type="button"
              onClick={() => executeCommand('insertHorizontalRule')}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-xs cursor-pointer font-semibold transition"
            >
              <Minus className="w-4 h-4 text-slate-500" />
              <span>Garis Pemisah</span>
            </button>
          </div>
        )}

        {/* --- TAB: TAMPILAN --- */}
        {activeRibbonTab === 'tampilan' && (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-3">
              <span className="text-slate-600 text-xs font-medium">Tema Lembar:</span>
              <button
                type="button"
                onClick={() => setPaperTheme('light')}
                className={`px-3 py-1.5 rounded-xl text-xs cursor-pointer ${
                  paperTheme === 'light'
                    ? 'bg-white text-blue-700 border border-blue-200 shadow-xs font-bold'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                }`}
              >
                Kertas Putih
              </button>
              <button
                type="button"
                onClick={() => setPaperTheme('dark')}
                className={`px-3 py-1.5 rounded-xl text-xs cursor-pointer ${
                  paperTheme === 'dark'
                    ? 'bg-slate-800 text-white border border-slate-700 shadow-xs font-bold'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                }`}
              >
                Kertas Gelap
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================= 3. ADVANCED MODAL: SISIPKAN LINK INTERNAL & EKSTERNAL ================= */}
      {showLinkModal && (
        <div className="bg-slate-50 border-b border-slate-200 p-4 text-xs animate-in fade-in duration-150">
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-blue-600" />
                <span className="font-bold text-sm text-slate-900">Sisipkan Tautan (Link)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Link Mode Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <button
                type="button"
                onClick={() => setLinkTab('internal')}
                className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer transition ${
                  linkTab === 'internal'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Pilih Artikel TechSoe (Internal Link)
              </button>
              <button
                type="button"
                onClick={() => setLinkTab('external')}
                className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer transition ${
                  linkTab === 'external'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Link Kustom / Eksternal
              </button>
            </div>

            {/* Custom Anchor Text Input */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Teks Yang Ditampilkan (Anchor Text):
              </label>
              <input
                type="text"
                value={linkText}
                onChange={(e) => setLinkText(e.target.value)}
                placeholder="Contoh: Tips Memilih Jasa Pembuatan Website yang Tepat"
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 shadow-xs"
              />
            </div>

            {/* TAB 1: INTERNAL ARTICLES SELECTOR */}
            {linkTab === 'internal' && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={linkSearch}
                    onChange={(e) => setLinkSearch(e.target.value)}
                    placeholder="Ketik untuk mencari judul artikel..."
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 text-xs shadow-xs"
                  />
                </div>

                <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg bg-white divide-y divide-slate-100">
                  {filteredInternalArticles.map((art) => (
                    <button
                      key={art.slug}
                      type="button"
                      onClick={() => {
                        setLinkUrl(`/blog/${art.slug}`);
                        if (!linkText.trim()) {
                          setLinkText(art.title);
                        }
                      }}
                      className={`w-full text-left p-2.5 hover:bg-blue-50/80 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        linkUrl === `/blog/${art.slug}` ? 'bg-blue-50 border-l-4 border-blue-600' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 text-xs truncate">{art.title}</div>
                        <div className="text-[10px] text-slate-400">/blog/{art.slug} &bull; {art.category || 'Artikel'}</div>
                      </div>
                      {linkUrl === `/blog/${art.slug}` && (
                        <Check className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                    </button>
                  ))}
                  {filteredInternalArticles.length === 0 && (
                    <div className="p-4 text-center text-slate-400 text-xs">
                      Tidak ditemukan artikel dengan kata kunci tersebut.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: EXTERNAL / CUSTOM LINK */}
            {linkTab === 'external' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  URL Tujuan (Internal / Eksternal):
                </label>
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://... atau /#kontak"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 shadow-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-semibold cursor-pointer transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleInsertLinkSubmit()}
                disabled={!linkUrl}
                className="px-4 py-1.5 bg-[#2b579a] hover:bg-[#204377] disabled:bg-slate-300 text-white rounded-lg font-bold cursor-pointer transition shadow-xs flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Sisipkan Link</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 4. MODAL: SISIPKAN REKOMENDASI ARTIKEL ("BACA JUGA") ================= */}
      {showRecommendModal && (
        <div className="bg-blue-50/70 border-b border-blue-200 p-4 text-xs animate-in fade-in duration-150">
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-blue-200">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span className="font-bold text-sm text-slate-900">
                  Sisipkan Komponen Rekomendasi Artikel ("Baca Juga")
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowRecommendModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed">
              Komponen ini akan disisipkan di posisi kursor sebagai kartu rekomendasi interaktif lengkap dengan <strong>thumbnail</strong>, <strong>kategori</strong>, <strong>judul</strong>, dan tombol <strong>"Baca Selengkapnya &rarr;"</strong> untuk meningkatkan penjelajahan pembaca.
            </p>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={recommendSearch}
                onChange={(e) => setRecommendSearch(e.target.value)}
                placeholder="Cari artikel yang ingin direkomendasikan..."
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 text-xs shadow-xs"
              />
            </div>

            <div className="max-h-56 overflow-y-auto border border-blue-200 rounded-xl bg-white divide-y divide-slate-100">
              {filteredRecommendArticles.map((art) => (
                <div
                  key={art.slug}
                  className="p-3 hover:bg-blue-50/60 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Thumbnail preview */}
                    <div className="w-14 h-10 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={art.image_url || '/projects/blog_1.png'}
                        alt={art.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">
                        {art.category || 'Artikel'}
                      </span>
                      <h4 className="font-bold text-xs text-slate-900 truncate">{art.title}</h4>
                      <p className="text-[10px] text-slate-400 truncate">/blog/{art.slug}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleInsertRecommendation(art)}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs cursor-pointer transition shrink-0 shadow-xs"
                  >
                    Sisipkan Ini
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-blue-200">
              <button
                type="button"
                onClick={() => setShowRecommendModal(false)}
                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-semibold cursor-pointer transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 5. DOCUMENT EDITING CANVAS ================= */}
      <div className="relative min-h-[520px] max-h-[750px] overflow-y-auto bg-slate-100/90 p-4 sm:p-8 flex justify-center border-b border-slate-200">
        {viewMode === 'word' && (
          <div
            className={`w-full max-w-3xl min-h-[620px] rounded-lg shadow-lg p-8 sm:p-14 transition-all relative ${
              paperTheme === 'light'
                ? 'bg-white text-slate-900 border border-slate-200'
                : 'bg-slate-900 text-slate-100 border border-slate-800'
            }`}
          >
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleEditorInput}
              onKeyDown={handleKeyDown}
              className={`w-full h-full min-h-[560px] outline-none font-sans text-base leading-relaxed tracking-normal focus:outline-none ${
                paperTheme === 'light'
                  ? 'text-slate-900 selection:bg-blue-100 selection:text-blue-900'
                  : 'text-slate-100 selection:bg-blue-800 selection:text-white'
              }`}
              style={{ minHeight: '520px' }}
            />
          </div>
        )}

        {viewMode === 'split' && (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div
              className={`rounded-xl shadow-md p-6 h-[580px] overflow-y-auto ${
                paperTheme === 'light'
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'bg-slate-900 text-slate-100 border border-slate-800'
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3 border-b border-slate-200 pb-1">
                Lembar Kerja Word (Ketik &amp; Format Langsung)
              </div>
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={handleEditorInput}
                onKeyDown={handleKeyDown}
                className="w-full min-h-[500px] outline-none font-sans text-sm leading-relaxed"
              />
            </div>

            <div className="bg-white text-slate-900 border border-slate-200 rounded-xl shadow-md p-6 h-[580px] overflow-y-auto">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-3 border-b border-slate-200 pb-1 flex items-center justify-between">
                <span>Pratinjau Hasil Akhir Artikel</span>
                <span className="text-[10px] text-slate-500">Live Render</span>
              </div>
              <div className="prose prose-slate prose-blue max-w-none prose-headings:font-bold prose-headings:text-slate-900 prose-p:leading-relaxed prose-img:rounded-xl">
                {value.trim() ? (
                  <ReactMarkdown>{value}</ReactMarkdown>
                ) : (
                  <p className="text-slate-400 italic">Pratinjau artikel akan muncul di sini saat Anda mengetik...</p>
                )}
              </div>
            </div>
          </div>
        )}

        {viewMode === 'preview' && (
          <div className="w-full max-w-3xl min-h-[600px] rounded-xl shadow-lg p-8 sm:p-12 bg-white border border-slate-200 text-slate-900">
            <div className="prose prose-slate prose-blue max-w-none prose-headings:font-bold prose-headings:text-slate-900 prose-img:rounded-2xl prose-p:leading-relaxed prose-li:leading-relaxed">
              {value.trim() ? (
                <ReactMarkdown>{value}</ReactMarkdown>
              ) : (
                <p className="text-slate-400 italic text-center py-20">
                  Belum ada konten artikel untuk ditampilkan. Silakan beralih ke tombol <strong>"Lembar Word"</strong> untuk mulai mengetik.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ================= 6. STATUS BAR ================= */}
      <div className="bg-white border-t border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-4 text-[11px] text-slate-500 select-none">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-slate-700">Halaman 1</span>
          <span className="hidden sm:inline text-slate-300">|</span>
          <span>
            Jumlah Kata: <strong className="text-slate-900">{wordsCount}</strong> kata
          </span>
          <span className="hidden sm:inline text-slate-300">|</span>
          <span className="hidden sm:inline">
            Karakter: <strong className="text-slate-900">{charsCount}</strong>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-emerald-700 font-semibold flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> Internal Linking &amp; Inline Recommender Siap
          </span>
          <span className="hidden sm:inline text-slate-300">|</span>
          <span className="text-slate-600">
            Estimasi: <strong className="text-slate-900">~{readTimeEstimate} Menit</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
