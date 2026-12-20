'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Languages,
  List,
  Minus,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { stripArabicDiacritics } from '@/lib/arabic';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import type { BookReaderPayload } from '@/lib/maktabah/reader-service';

type ReaderTheme = 'white' | 'cream' | 'dark';
type TranslationMode = 'modern_id' | 'tahqiq_pesantren';

const THEME_STYLES: Readonly<
  Record<
    ReaderTheme,
    { pageBg: string; cardBg: string; border: string; text: string; muted: string; matanBg: string; footnoteBg: string }
  >
> = {
  white: {
    pageBg: 'bg-[#f4f2ec]',
    cardBg: 'bg-[#ffffff]',
    border: 'border-[#e3dccb]',
    text: 'text-[#16201c]',
    muted: 'text-[#626f69]',
    matanBg: 'bg-[#f8f5ec] border-[#d6b672]',
    footnoteBg: 'border-[#ddd4be]',
  },
  cream: {
    pageBg: 'bg-[#ede4cf]',
    cardBg: 'bg-[#faf5e8]',
    border: 'border-[#dccaa2]',
    text: 'text-[#211c14]',
    muted: 'text-[#6b5e4a]',
    matanBg: 'bg-[#f3ead4] border-[#c29642]',
    footnoteBg: 'border-[#d3be91]',
  },
  dark: {
    pageBg: 'bg-[#0b100e]',
    cardBg: 'bg-[#121916]',
    border: 'border-[#24342d]',
    text: 'text-[#e9e3d5]',
    muted: 'text-[#9aa7a1]',
    matanBg: 'bg-[#18241f] border-[#b69246]',
    footnoteBg: 'border-[#293a32]',
  },
};

interface WhitePaperReaderClientProps {
  payload: BookReaderPayload;
  isAuthenticated?: boolean;
}

export function WhitePaperReaderClient({
  payload,
  isAuthenticated = false,
}: WhitePaperReaderClientProps) {
  const [theme, setTheme] = useState<ReaderTheme>('white');
  const [showHarakat, setShowHarakat] = useState(true);
  const [fontSize, setFontSize] = useState(26);
  const [fihrisOpen, setFihrisOpen] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [transMode, setTransMode] = useState<TranslationMode>('modern_id');
  const [copied, setCopied] = useState(false);

  // Live generated state (used by Sprint 9 AI endpoints)
  const [generatedModern, setGeneratedModern] = useState<string | null>(
    payload.page?.cachedTranslationModern ?? null,
  );
  const [generatedPesantren, setGeneratedPesantren] = useState<string | null>(
    payload.page?.cachedTranslationPesantren ?? null,
  );
  const [generatedHarakat, setGeneratedHarakat] = useState<string | null>(
    payload.page?.bodyDiacritizedAr ?? null,
  );
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const activeTheme = THEME_STYLES[theme];
  const { book, page, toc } = payload;

  // Silent background prefetch for next pages (N+1..N+3) so flipping feels instant.
  useEffect(() => {
    if (!page || payload.source !== 'database') return;
    const qs = new URLSearchParams({
      slug: book.slug,
      page: String(page.pageNumber),
      volume: String(page.volumeNumber),
    });
    void fetch(`/api/maktabah/prefetch?${qs.toString()}`).catch(() => undefined);
  }, [book.slug, page, payload.source]);

  const displayedMatan = page?.matanAr
    ? showHarakat
      ? page.matanAr
      : stripArabicDiacritics(page.matanAr)
    : null;

  const displayedSyarah = page
    ? showHarakat
      ? (generatedHarakat ?? page.syarahAr)
      : stripArabicDiacritics(page.syarahAr)
    : '';

  const displayedFootnotes = page?.footnotesAr
    ? showHarakat
      ? page.footnotesAr
      : stripArabicDiacritics(page.footnotesAr)
    : null;

  const activeTranslation =
    transMode === 'modern_id' ? generatedModern : generatedPesantren;

  function handleCopyCitation(): void {
    if (!page) return;
    void navigator.clipboard.writeText(page.citationText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleGenerateTranslation(): Promise<void> {
    if (!page) return;
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await fetch('/api/maktabah/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: page.id,
          bookSlug: book.slug,
          textAr: page.matanAr ? `${page.matanAr}\n\n${page.syarahAr}` : page.syarahAr,
          style: transMode,
        }),
      });
      const json = (await res.json()) as { translatedText?: string; error?: string };
      if (!res.ok || !json.translatedText) {
        setAiNotice(json.error ?? 'Layanan terjemah AI belum tersedia.');
        return;
      }
      if (transMode === 'modern_id') setGeneratedModern(json.translatedText);
      else setGeneratedPesantren(json.translatedText);
    } catch {
      setAiNotice('Gagal menghubungi layanan terjemah.');
    } finally {
      setAiBusy(false);
    }
  }

  async function handleGenerateHarakat(): Promise<void> {
    if (!page) return;
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await fetch('/api/maktabah/diacritize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: page.id,
          textAr: page.syarahAr,
        }),
      });
      const json = (await res.json()) as { diacritizedText?: string; error?: string };
      if (!res.ok || !json.diacritizedText) {
        setAiNotice(json.error ?? 'Layanan harakat AI belum tersedia.');
        return;
      }
      setGeneratedHarakat(json.diacritizedText);
      setShowHarakat(true);
    } catch {
      setAiNotice('Gagal memproses tasykil.');
    } finally {
      setAiBusy(false);
    }
  }

  const prevPage = page && page.pageNumber > 1 ? page.pageNumber - 1 : null;
  const nextPage = page && page.pageNumber < Math.max(book.totalPages, page.pageNumber) ? page.pageNumber + 1 : null;

  return (
    <div className={`min-h-[calc(100vh-112px)] transition-colors duration-300 ${activeTheme.pageBg} ${activeTheme.text}`}>
      {/* Sticky Minimal Reader Toolbar */}
      <div
        className={`sticky top-[68px] z-30 border-b backdrop-blur-md xl:top-[112px] ${activeTheme.cardBg}/95 ${activeTheme.border}`}
      >
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/kitab"
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${activeTheme.border} hover:opacity-80`}
              aria-label="Kembali ke katalog kitab"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="truncate font-serif text-sm font-semibold">{book.titleLatin}</p>
              <p className={`truncate text-[11px] ${activeTheme.muted}`}>{book.authorNameLatin}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {/* Harakat Toggle */}
            <button
              type="button"
              onClick={() => setShowHarakat((v) => !v)}
              className={`h-8 rounded-full border px-3 font-semibold transition ${
                showHarakat
                  ? 'border-emerald-800 bg-emerald-900 text-parchment-50'
                  : `${activeTheme.border} bg-transparent`
              }`}
            >
              {showHarakat ? 'Berharakat' : 'Gundul'}
            </button>

            {/* Font Size */}
            <div className={`flex h-8 items-center rounded-full border px-1 ${activeTheme.border}`}>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(18, s - 2))}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/5"
                aria-label="Perkecil huruf"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="px-1.5 text-[10.5px] font-semibold">A</span>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(38, s + 2))}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/5"
                aria-label="Perbesar huruf"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            {/* 3 Theme Swatches */}
            <div className={`flex h-8 items-center gap-1 rounded-full border px-1.5 ${activeTheme.border}`}>
              {(
                [
                  { id: 'white', label: 'Putih', swatch: 'bg-white border-neutral-300' },
                  { id: 'cream', label: 'Krem', swatch: 'bg-[#f4e8ca] border-[#c8ae74]' },
                  { id: 'dark', label: 'Malam', swatch: 'bg-[#121916] border-[#42594e]' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  title={`Tema ${t.label}`}
                  aria-label={`Tema ${t.label}`}
                  className={`h-5 w-5 rounded-full border transition ${t.swatch} ${
                    theme === t.id ? 'ring-2 ring-gold-500 ring-offset-1' : ''
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => setTranslateOpen((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-semibold transition ${
                translateOpen
                  ? 'border-gold-500 bg-gold-500 text-emerald-950'
                  : `${activeTheme.border}`
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Terjemah</span>
            </button>

            <button
              type="button"
              onClick={() => setFihrisOpen(true)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-semibold ${activeTheme.border}`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Fihris</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Reader Grid */}
      <div
        className={`mx-auto grid max-w-[1320px] gap-6 px-4 py-8 ${
          translateOpen ? 'lg:grid-cols-[1fr_390px]' : 'max-w-[920px]'
        }`}
      >
        {/* White-Paper Kitab Sheet */}
        <article
          className={`mx-auto w-full rounded-2xl border p-6 shadow-[0_18px_40px_-20px_rgba(7,38,29,0.22)] sm:p-10 md:p-12 ${activeTheme.cardBg} ${activeTheme.border}`}
        >
          {page ? (
            <>
              {/* Running Book Header */}
              <div
                className={`mb-7 flex items-center justify-between border-b pb-3 text-xs ${activeTheme.border} ${activeTheme.muted}`}
              >
                <span className="font-arab text-sm" lang="ar" dir="rtl">
                  {book.titleAr}
                </span>
                <span className="font-arab text-sm font-semibold" lang="ar" dir="rtl">
                  ج {toArabicIndicNumber(page.volumeNumber)} · ص{' '}
                  {toArabicIndicNumber(page.pageNumber)}
                </span>
              </div>

              {/* Matan Box */}
              {displayedMatan ? (
                <section
                  aria-label="Matan Kitab"
                  lang="ar"
                  dir="rtl"
                  style={{ fontSize: `${Math.max(18, fontSize - 2)}px` }}
                  className={`font-arab mb-7 rounded-xl border-r-4 px-6 py-5 text-right font-bold leading-[2.15] ${activeTheme.matanBg}`}
                >
                  <span
                    lang="id"
                    dir="ltr"
                    className={`mb-2 block text-left font-sans text-[10px] font-bold uppercase tracking-[0.14em] ${activeTheme.muted}`}
                  >
                    Matan
                  </span>
                  {displayedMatan}
                </section>
              ) : null}

              {/* Syarah Body */}
              <section
                aria-label="Syarah"
                lang="ar"
                dir="rtl"
                style={{ fontSize: `${fontSize}px` }}
                className="font-arab whitespace-pre-line text-right leading-[2.3]"
              >
                {displayedSyarah}
              </section>

              {/* Harakat status notice */}
              {!generatedHarakat && showHarakat ? (
                <div
                  className={`mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed px-3.5 py-2 text-[11px] ${activeTheme.border} ${activeTheme.muted}`}
                >
                  <span>Teks ini belum memiliki harakat lengkap tersimpan di server.</span>
                  {isAuthenticated ? (
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={() => void handleGenerateHarakat()}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-900 px-3 py-1 font-semibold text-parchment-50 disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3" />
                      {aiBusy ? 'Memproses…' : 'Generate Harakat'}
                    </button>
                  ) : (
                    <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
                      Masuk untuk Generate Harakat →
                    </Link>
                  )}
                </div>
              ) : null}

              {/* Hasyiyah / Footnotes */}
              {displayedFootnotes ? (
                <footer
                  aria-label="Hasyiyah dan catatan kaki"
                  className={`mt-9 border-t pt-5 ${activeTheme.footnoteBg}`}
                >
                  <p className={`mb-2 text-[10px] font-bold uppercase tracking-[0.14em] ${activeTheme.muted}`}>
                    Hasyiyah &amp; Catatan Kaki
                  </p>
                  <p
                    lang="ar"
                    dir="rtl"
                    style={{ fontSize: `${Math.max(15, fontSize - 7)}px` }}
                    className={`font-arab whitespace-pre-line text-right leading-[2.05] ${activeTheme.muted}`}
                  >
                    {displayedFootnotes}
                  </p>
                </footer>
              ) : null}

              {/* Academic Citation & Paging */}
              <div
                className={`mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs ${activeTheme.border}`}
              >
                <button
                  type="button"
                  onClick={handleCopyCitation}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-medium ${activeTheme.border}`}
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? 'Sitasi Tersalin!' : 'Salin Sitasi'}
                </button>

                <div className="flex items-center gap-2">
                  {prevPage ? (
                    <Link
                      href={`/kitab/${book.slug}?v=${page.volumeNumber}&p=${prevPage}`}
                      className={`inline-flex h-9 items-center gap-1 rounded-full border px-4 font-semibold ${activeTheme.border}`}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Hlm {prevPage}
                    </Link>
                  ) : null}
                  {nextPage ? (
                    <Link
                      href={`/kitab/${book.slug}?v=${page.volumeNumber}&p=${nextPage}`}
                      className="inline-flex h-9 items-center gap-1 rounded-full bg-emerald-900 px-4 font-semibold text-parchment-50 hover:bg-emerald-800"
                    >
                      Hlm {nextPage}
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  ) : null}
                </div>
              </div>
            </>
          ) : (
            <div className="py-16 text-center text-sm">
              Halaman ini belum tersedia di pustaka lokal.
            </div>
          )}
        </article>

        {/* Split-Screen / Mobile Bottom Sheet Translation Panel */}
        {translateOpen && page ? (
          <aside
            className={`h-fit rounded-2xl border p-5 shadow-md lg:sticky lg:top-[176px] ${activeTheme.cardBg} ${activeTheme.border}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Languages className="h-4 w-4 text-gold-600" />
                <h2 className="font-serif text-lg font-semibold">Terjemah Halaman</h2>
              </div>
              <button
                type="button"
                onClick={() => setTranslateOpen(false)}
                className="rounded-md p-1 hover:bg-black/5"
                aria-label="Tutup panel terjemah"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className={`mb-4 grid grid-cols-2 gap-1 rounded-lg border p-1 text-xs ${activeTheme.border}`}>
              <button
                type="button"
                onClick={() => setTransMode('modern_id')}
                className={`rounded-md py-1.5 font-semibold transition ${
                  transMode === 'modern_id' ? 'bg-emerald-900 text-parchment-50' : ''
                }`}
              >
                Ilmiah Modern
              </button>
              <button
                type="button"
                onClick={() => setTransMode('tahqiq_pesantren')}
                className={`rounded-md py-1.5 font-semibold transition ${
                  transMode === 'tahqiq_pesantren' ? 'bg-emerald-900 text-parchment-50' : ''
                }`}
              >
                Pesantren / Makna
              </button>
            </div>

            {aiNotice ? (
              <p className="mb-3 rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-900">
                {aiNotice}
              </p>
            ) : null}

            {activeTranslation ? (
              <div className="space-y-3 text-sm leading-[1.85]">
                <p>{activeTranslation}</p>
                <p className={`text-[10.5px] ${activeTheme.muted}`}>
                  Tersimpan permanen di cache pustaka Nahdlatut Turats (gratis dibaca publik).
                </p>
              </div>
            ) : (
              <div className="space-y-3 py-4 text-center text-xs">
                <p className={activeTheme.muted}>
                  Belum ada terjemahan <strong>{transMode === 'modern_id' ? 'Ilmiah Modern' : 'Pesantren'}</strong> untuk halaman ini.
                </p>
                {isAuthenticated ? (
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void handleGenerateTranslation()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-900 px-5 font-semibold text-parchment-50 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {aiBusy ? 'Menerjemahkan…' : 'Terjemahkan Halaman'}
                  </button>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex h-9 items-center rounded-full border border-emerald-800 px-5 font-semibold text-emerald-800"
                  >
                    Masuk untuk Menerjemahkan
                  </Link>
                )}
              </div>
            )}
          </aside>
        ) : null}
      </div>

      {/* RTL Fihris Drawer */}
      {fihrisOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs"
          onClick={() => setFihrisOpen(false)}
        >
          <div
            className={`absolute inset-y-0 right-0 flex w-[min(360px,88vw)] flex-col border-l p-5 shadow-2xl ${activeTheme.cardBg} ${activeTheme.border}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`mb-4 flex items-center justify-between border-b pb-3 ${activeTheme.border}`}>
              <h2 className="font-arab text-xl font-bold" lang="ar" dir="rtl">
                فهرس الكتاب
              </h2>
              <button
                type="button"
                onClick={() => setFihrisOpen(false)}
                className="rounded-lg p-1.5 hover:bg-black/5"
                aria-label="Tutup daftar isi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto">
              {toc.map((item) => (
                <Link
                  key={item.id}
                  href={`/kitab/${book.slug}?v=${item.volumeNumber}&p=${item.pageNumber}`}
                  onClick={() => setFihrisOpen(false)}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm transition hover:border-gold-400 ${
                    page?.pageNumber === item.pageNumber
                      ? 'border-emerald-700 bg-emerald-soft/40'
                      : activeTheme.border
                  }`}
                >
                  <span lang="ar" dir="rtl" className="font-arab flex-1 text-right font-semibold">
                    {item.titleAr}
                  </span>
                  <span className={`shrink-0 text-[11px] ${activeTheme.muted}`}>
                    ص {toArabicIndicNumber(item.pageNumber)}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
