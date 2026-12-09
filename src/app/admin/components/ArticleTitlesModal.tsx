"use client";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  X,
  Copy,
  Check,
  Download,
  List,
  Sparkles,
  Search,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Edit,
} from 'lucide-react';

export interface ArticleTitleItem {
  id: string;
  title: string;
  slug: string;
  category?: string;
  published?: boolean;
  created_at?: string;
}

interface ArticleTitlesModalProps {
  isOpen: boolean;
  onClose: () => void;
  articles: ArticleTitleItem[];
}

export default function ArticleTitlesModal({
  isOpen,
  onClose,
  articles,
}: ArticleTitlesModalProps) {
  const [activeTab, setActiveTab] = useState<'list' | 'gpt-prompt' | 'plain'>('gpt-prompt');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [plainFormat, setPlainFormat] = useState<'numbered' | 'with-category' | 'with-url'>('numbered');
  const [focusTopic, setFocusTopic] = useState('');
  const [ideaCount, setIdeaCount] = useState('15');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredArticles = useMemo(() => {
    return articles.filter((art) => {
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'published' && art.published !== false) ||
        (statusFilter === 'draft' && art.published === false);

      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        (art.title || '').toLowerCase().includes(q) ||
        (art.category || '').toLowerCase().includes(q) ||
        (art.slug || '').toLowerCase().includes(q);

      return matchStatus && matchQuery;
    });
  }, [articles, searchQuery, statusFilter]);

  const publishedCount = useMemo(
    () => articles.filter((a) => a.published !== false).length,
    [articles]
  );
  const draftCount = articles.length - publishedCount;

  // Plain text formatted titles (uses filteredArticles or all articles)
  const plainTitlesText = useMemo(() => {
    return filteredArticles
      .map((art, i) => {
        const title = (art.title || '').trim();
        if (plainFormat === 'with-category') {
          return `${i + 1}. [${art.category || 'Umum'}] ${title}`;
        }
        if (plainFormat === 'with-url') {
          return `${i + 1}. ${title} — https://techsoe.com/blog/${art.slug}`;
        }
        return `${i + 1}. ${title}`;
      })
      .join('\n');
  }, [filteredArticles, plainFormat]);

  // All titles numbered for ChatGPT anti-duplicate SEO prompt
  const allTitlesNumbered = useMemo(() => {
    return articles
      .map((art, i) => `${i + 1}. ${(art.title || '').trim()} (${art.category || 'Umum'})`)
      .join('\n');
  }, [articles]);

  const gptSeoPrompt = useMemo(() => {
    const focusBlock = focusTopic.trim()
      ? `\nFokus topik / niche yang ingin saya prioritaskan kali ini: **${focusTopic.trim()}**.`
      : '';

    return `Bertindaklah sebagai Senior SEO Strategist & Content Marketing Expert untuk pasar Indonesia.

Saya mengelola website **TechSoe (Teknologi Inovasi Soedirman — https://techsoe.com)**, yaitu Software House & Partner Digital di Purwokerto, Banyumas, Jawa Tengah yang melayani:
- Jasa pembuatan website (company profile, UMKM, toko online, landing page, portal instansi/desa/sekolah)
- Pengembangan aplikasi web & sistem informasi custom (ERP, CRM, POS, inventaris, akademik, LMS, HRM)
- Pengembangan aplikasi mobile (Android & iOS) & UI/UX Design
- Layanan pengadaan sekolah/instansi (SIPLah / Dana BOS) & transformasi digital bisnis

Saat ini kami SUDAH memiliki **${articles.length} judul artikel** berikut di blog kami:
${allTitlesNumbered}
${focusBlock}

**Tugas Anda:**
1. Analisis daftar ${articles.length} judul di atas untuk menemukan *content gap* (topik penting, kata kunci transaksional/komersial, studi kasus, perbandingan, masalah klien, maupun keyword lokal Banyumas Raya / Jawa Tengah / nasional yang BELUM dibahas).
2. Sarankan **${ideaCount} ide judul artikel SEO baru yang 100% UNIK** — DILARANG menyarankan judul yang sama, mirip, atau tumpang tindih (*keyword cannibalization*) dengan daftar yang sudah ada di atas.
3. Susun rekomendasi dalam format tabel berisi:
   - **No**
   - **Ide Judul Artikel (Click-worthy & SEO-friendly)**
   - **Target Keyword Utama**
   - **Search Intent** (Informational / Commercial / Transactional / Local SEO)
   - **Kategori Disarankan** (Bisnis & Teknologi / Web Development / Mobile Apps / UI/UX Design / Sistem Informasi / Tutorial & Tips)
   - **Alasan Potensi Ranking & Konversi Klien**
4. Urutkan dari yang paling berpotensi cepat naik di Google & mudah dikutip oleh AI (ChatGPT Search / Google AI Overview).`;
  }, [articles.length, allTitlesNumbered, focusTopic, ideaCount]);

  if (!isOpen) return null;

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    }
  };

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob(['\uFEFF' + content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadTxt = () => {
    const today = new Date().toISOString().slice(0, 10);
    const content = activeTab === 'gpt-prompt' ? gptSeoPrompt : plainTitlesText;
    const filename =
      activeTab === 'gpt-prompt'
        ? `prompt-seo-chatgpt-techsoe-${today}.txt`
        : `daftar-judul-artikel-techsoe-${today}.txt`;
    triggerDownload(content, filename, 'text/plain;charset=utf-8;');
  };

  const handleDownloadCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const header = ['No', 'Judul Artikel', 'Kategori', 'Status', 'Slug', 'URL'].join(',');
    const rows = filteredArticles.map((art, idx) =>
      [
        idx + 1,
        escapeCsv(art.title),
        escapeCsv(art.category || 'Umum'),
        escapeCsv(art.published !== false ? 'Diterbitkan' : 'Draft'),
        escapeCsv(art.slug),
        escapeCsv(`https://techsoe.com/blog/${art.slug}`),
      ].join(',')
    );
    triggerDownload([header, ...rows].join('\n'), `daftar-judul-artikel-techsoe-${today}.csv`, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/65 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* HEADER */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 bg-gradient-to-r from-slate-50 via-blue-50/40 to-indigo-50/40">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100/80 px-2.5 py-0.5 rounded-full mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Riset SEO &amp; Anti-Duplikat AI</span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
              Semua Judul Artikel &amp; Ekspor untuk ChatGPT ({articles.length})
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {publishedCount} diterbitkan &bull; {draftCount} draft &bull; Kirim daftar ini ke ChatGPT agar menyarankan ide judul SEO baru yang belum pernah dibuat.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TABS & EXPORT QUICK BAR */}
        <div className="px-6 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('gpt-prompt')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'gpt-prompt'
                  ? 'bg-[#172657] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Prompt Siap ChatGPT</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-[#172657] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Daftar Judul ({filteredArticles.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('plain')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'plain'
                  ? 'bg-[#172657] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Teks Mentah</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 transition cursor-pointer"
              title="Unduh file .TXT"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor .TXT</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200 transition cursor-pointer"
              title="Unduh file .CSV (bisa dibuka di Excel / di-upload ke ChatGPT)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ekspor .CSV</span>
            </button>
          </div>
        </div>

        {/* BODY CONTENT */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* TAB 1: PROMPT SIAP CHATGPT */}
          {activeTab === 'gpt-prompt' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Fokus Topik Baru (Opsional)
                  </label>
                  <input
                    type="text"
                    value={focusTopic}
                    onChange={(e) => setFocusTopic(e.target.value)}
                    placeholder="Contoh: jasa aplikasi kasir UMKM, website sekolah SIPLah, ERP pabrik..."
                    className="w-full bg-white border border-slate-300 focus:border-blue-600 rounded-xl px-3.5 py-2 text-xs text-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Jumlah Ide Judul
                  </label>
                  <select
                    value={ideaCount}
                    onChange={(e) => setIdeaCount(e.target.value)}
                    className="w-full bg-white border border-slate-300 focus:border-blue-600 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
                  >
                    <option value="10">10 Ide Judul Baru</option>
                    <option value="15">15 Ide Judul Baru</option>
                    <option value="20">20 Ide Judul Baru</option>
                    <option value="30">30 Ide Judul Baru</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-700">
                  Prompt Otomatis (sudah memuat seluruh {articles.length} judul yang ada):
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(gptSeoPrompt, 'prompt')}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer ${
                      copiedKey === 'prompt'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#172657] hover:bg-[#1f3373] text-white'
                    }`}
                  >
                    {copiedKey === 'prompt' ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Prompt Tersalin!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Salin Prompt ChatGPT
                      </>
                    )}
                  </button>
                  <a
                    href="https://chatgpt.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition"
                  >
                    <span>Buka ChatGPT</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <textarea
                readOnly
                value={gptSeoPrompt}
                rows={14}
                className="w-full bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed p-4 rounded-2xl border border-slate-800 outline-none select-all"
              />
            </div>
          )}

          {/* TAB 2: DAFTAR SEMUA JUDUL INTERAKTIF */}
          {activeTab === 'list' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari judul, kategori, atau slug..."
                    className="w-full bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white rounded-xl pl-10 pr-3.5 py-2 text-xs text-slate-900 outline-none transition"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 outline-none"
                >
                  <option value="all">Semua Status ({articles.length})</option>
                  <option value="published">Diterbitkan ({publishedCount})</option>
                  <option value="draft">Draft ({draftCount})</option>
                </select>

                <button
                  type="button"
                  onClick={() => handleCopy(plainTitlesText, 'list-all')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    copiedKey === 'list-all'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#172657] hover:bg-[#1f3373] text-white'
                  }`}
                >
                  {copiedKey === 'list-all' ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Semua Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Salin {filteredArticles.length} Judul
                    </>
                  )}
                </button>
              </div>

              {filteredArticles.length === 0 ? (
                <div className="p-10 text-center text-slate-500 text-xs bg-slate-50 rounded-2xl border border-slate-200">
                  Tidak ada judul yang cocok dengan pencarian Anda.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden bg-white">
                  {filteredArticles.map((art, index) => (
                    <div
                      key={art.id || art.slug}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                            {art.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100 text-[10px] font-bold">
                              {art.category || 'Umum'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                art.published !== false
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                            >
                              {art.published !== false ? 'Diterbitkan' : 'Draft'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono truncate max-w-[260px]">
                              /blog/{art.slug}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopy(art.title, `item-${art.id}`)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                          title="Salin judul ini"
                        >
                          {copiedKey === `item-${art.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <Link
                          href={`/admin/articles/${art.id}/edit`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                          title="Edit artikel"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={`/blog/${art.slug}`}
                          target="_blank"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition"
                          title="Lihat artikel publik"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TEKS MENTAH (PLAIN EXPORT) */}
          {activeTab === 'plain' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPlainFormat('numbered')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      plainFormat === 'numbered'
                        ? 'bg-blue-50 text-blue-700 border-blue-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Judul Saja
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlainFormat('with-category')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      plainFormat === 'with-category'
                        ? 'bg-blue-50 text-blue-700 border-blue-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Judul + Kategori
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlainFormat('with-url')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      plainFormat === 'with-url'
                        ? 'bg-blue-50 text-blue-700 border-blue-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Judul + URL
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(plainTitlesText, 'plain')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition cursor-pointer ${
                    copiedKey === 'plain'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#172657] hover:bg-[#1f3373] text-white'
                  }`}
                >
                  {copiedKey === 'plain' ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Salin Daftar Teks
                    </>
                  )}
                </button>
              </div>

              <textarea
                readOnly
                value={plainTitlesText}
                rows={15}
                className="w-full bg-slate-50 text-slate-800 font-mono text-xs leading-relaxed p-4 rounded-2xl border border-slate-200 outline-none select-all"
              />
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            Tips: Gunakan tab <strong>Prompt Siap ChatGPT</strong> lalu klik <strong>Salin</strong> &rarr; tempel di ChatGPT untuk riset judul SEO tanpa duplikat.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold cursor-pointer transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
