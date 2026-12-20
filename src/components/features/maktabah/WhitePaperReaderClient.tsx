'use client';

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Languages,
  List,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import { stripArabicDiacritics } from '@/lib/arabic';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import type { BookReaderPayload, ReaderPageData } from '@/lib/maktabah/reader-service';

type ReaderTheme = 'white' | 'cream' | 'dark';
type ViewMode = '2up' | '1up' | 'scroll';
type TranslationMode = 'modern_id' | 'tahqiq_pesantren';

interface ThemePalette {
  desk: string;
  bar: string;
  barBorder: string;
  barText: string;
  barMuted: string;
  paper: string;
  paperText: string;
  paperMuted: string;
  rule: string;
  matanText: string;
}

const THEME_PALETTES: Readonly<Record<ReaderTheme, ThemePalette>> = {
  white: {
    desk: 'bg-[#dad7d0]',
    bar: 'bg-[#222423] text-[#f2f0eb]',
    barBorder: 'border-[#3a3d3b]',
    barText: 'text-[#f2f0eb]',
    barMuted: 'text-[#a8aba8]',
    paper: 'bg-[#ffffff]',
    paperText: 'text-[#1c1b18]',
    paperMuted: 'text-[#55524b]',
    rule: 'border-[#2f2d28]/35',
    matanText: 'text-[#0e0d0b]',
  },
  cream: {
    desk: 'bg-[#cfc6b2]',
    bar: 'bg-[#242018] text-[#f5efe2]',
    barBorder: 'border-[#403729]',
    barText: 'text-[#f5efe2]',
    barMuted: 'text-[#b5aa94]',
    paper: 'bg-[#faf4e4]',
    paperText: 'text-[#241e15]',
    paperMuted: 'text-[#685b47]',
    rule: 'border-[#5a4a30]/35',
    matanText: 'text-[#14100a]',
  },
  dark: {
    desk: 'bg-[#090c0a]',
    bar: 'bg-[#121614] text-[#e7e2d6]',
    barBorder: 'border-[#28312c]',
    barText: 'text-[#e7e2d6]',
    barMuted: 'text-[#8e9892]',
    paper: 'bg-[#161c19]',
    paperText: 'text-[#e8e2d5]',
    paperMuted: 'text-[#9aa59f]',
    rule: 'border-[#b99b56]/30',
    matanText: 'text-[#f6f1e5]',
  },
};

/**
 * Splits classical Arabic text and promotes inline footnote markers like `(١)` or `(2)`
 * into refined typographic superscripts, preserving exact printed kitab feel.
 */
function renderWithSuperscriptMarkers(text: string): React.ReactNode {
  const tokens = text.split(/(\([٠-٩0-9]+\))/g);
  return tokens.map((token, idx) => {
    if (/^\([٠-٩0-9]+\)$/.test(token)) {
      return (
        <sup key={idx} className="mx-0.5 text-[0.62em] font-semibold opacity-80">
          {token}
        </sup>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

interface PrintedKitabSheetProps {
  bookTitleAr: string;
  authorNameAr: string;
  pageData: ReaderPageData;
  side: 'right' | 'left' | 'single';
  palette: ThemePalette;
  showHarakat: boolean;
  diacritizedOverride?: string | null;
  fontSize: number;
  fixedAspect: boolean;
}

function PrintedKitabSheet({
  bookTitleAr,
  authorNameAr,
  pageData,
  side,
  palette,
  showHarakat,
  diacritizedOverride,
  fontSize,
  fixedAspect,
}: PrintedKitabSheetProps) {
  const isLeftPage = side === 'left';
  const matanRaw = pageData.matanAr;
  const syarahRaw = diacritizedOverride ?? pageData.bodyDiacritizedAr ?? pageData.syarahAr;
  const footnotesRaw = pageData.footnotesAr;

  const matan = matanRaw
    ? showHarakat
      ? matanRaw
      : stripArabicDiacritics(matanRaw)
    : null;
  const syarah = showHarakat ? syarahRaw : stripArabicDiacritics(pageData.syarahAr);
  const footnotes = footnotesRaw
    ? showHarakat
      ? footnotesRaw
      : stripArabicDiacritics(footnotesRaw)
    : null;

  const syarahParagraphs = syarah
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const footnoteLines = footnotes
    ? footnotes
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  const spineShadow =
    side === 'right'
      ? 'shadow-[inset_18px_0_24px_-18px_rgba(0,0,0,0.22)]'
      : side === 'left'
        ? 'shadow-[inset_-18px_0_24px_-18px_rgba(0,0,0,0.22)]'
        : '';

  const sideBorder =
    side === 'right'
      ? 'border-l border-black/15'
      : side === 'left'
        ? 'border-r border-black/10'
        : '';

  return (
    <article
      aria-label={`Halaman ${pageData.pageNumber}`}
      dir="rtl"
      lang="ar"
      className={`relative flex w-full flex-col rounded-[2px] px-7 py-6 sm:px-10 sm:py-8 md:px-12 md:py-9 ${palette.paper} ${palette.paperText} ${spineShadow} ${sideBorder} ${
        fixedAspect ? 'min-h-[640px] lg:min-h-[700px] lg:aspect-[1/1.38]' : 'min-h-[620px]'
      }`}
    >
      {/* Classical Tarwisah (Running Header) */}
      <header className={`mb-6 flex items-center justify-between border-b pb-2.5 ${palette.rule}`}>
        <span className={`font-arab text-[15px] font-semibold leading-none ${palette.paperMuted}`}>
          {toArabicIndicNumber(pageData.pageNumber)}
        </span>

        <span
          className={`font-arab px-3 text-center text-[15px] leading-none tracking-wide ${palette.paperMuted}`}
        >
          {isLeftPage ? authorNameAr : `﴿ ${bookTitleAr} ﴾`}
        </span>

        {/* Invisible balance spacer for true centered title */}
        <span className="w-6 text-left text-[11px] opacity-0" aria-hidden="true">
          {toArabicIndicNumber(pageData.pageNumber)}
        </span>
      </header>

      {/* Main Typeset Column */}
      <div className="flex flex-1 flex-col">
        {/* Matan (Top of printed page — larger, NO SaaS box!) */}
        {matan ? (
          <section aria-label="Matan">
            <p
              style={{ fontSize: `${Math.round(fontSize * 1.12)}px` }}
              className={`font-arab text-justify leading-[2.05] font-semibold ${palette.matanText}`}
            >
              {renderWithSuperscriptMarkers(matan)}
            </p>
            {/* Traditional printed horizontal separator between Matan & Syarah */}
            <div className={`mx-auto my-5 w-[44%] border-t ${palette.rule}`} />
          </section>
        ) : null}

        {/* Syarah (Justified, traditional first-line indent) */}
        <section aria-label="Syarah" className="space-y-3">
          {syarahParagraphs.map((para, idx) => (
            <p
              key={idx}
              style={{ fontSize: `${fontSize}px`, textIndent: '1.65em' }}
              className="font-arab text-justify leading-[2.12]"
            >
              {renderWithSuperscriptMarkers(para)}
            </p>
          ))}
        </section>

        {/* Hasyiyah / Footnotes pinned cleanly to bottom of physical page */}
        {footnoteLines.length > 0 ? (
          <footer aria-label="Hasyiyah" className="mt-auto pt-8">
            <div className={`mb-2.5 w-[34%] border-t ${palette.rule}`} />
            <div className="space-y-1">
              {footnoteLines.map((line, idx) => (
                <p
                  key={idx}
                  style={{ fontSize: `${Math.max(12, Math.round(fontSize * 0.72))}px` }}
                  className={`font-arab text-justify leading-[1.85] ${palette.paperMuted}`}
                >
                  {line}
                </p>
              ))}
            </div>
          </footer>
        ) : null}
      </div>
    </article>
  );
}

interface WhitePaperReaderClientProps {
  payload: BookReaderPayload;
  isAuthenticated?: boolean;
}

export function WhitePaperReaderClient({
  payload,
  isAuthenticated = false,
}: WhitePaperReaderClientProps) {
  const { book, toc } = payload;

  // Merge all available pages cleanly by pageNumber.
  const pageMap = useMemo(() => {
    const map = new Map<number, ReaderPageData>();
    for (const p of payload.allPages) {
      map.set(p.pageNumber, p);
    }
    if (payload.page) {
      map.set(payload.page.pageNumber, payload.page);
    }
    return map;
  }, [payload.allPages, payload.page]);

  const sortedPages = useMemo(
    () => Array.from(pageMap.values()).sort((a, b) => a.pageNumber - b.pageNumber),
    [pageMap],
  );

  const minPage = sortedPages[0]?.pageNumber ?? 1;
  const maxPage = Math.max(
    book.totalPages,
    sortedPages[sortedPages.length - 1]?.pageNumber ?? 1,
  );

  const [currentPageNum, setCurrentPageNum] = useState<number>(
    payload.page?.pageNumber ?? minPage,
  );
  const [viewMode, setViewMode] = useState<ViewMode>('2up');
  const [theme, setTheme] = useState<ReaderTheme>('white');
  const [showHarakat, setShowHarakat] = useState(true);
  const [fontSize, setFontSize] = useState(20);
  const [fihrisOpen, setFihrisOpen] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [transMode, setTransMode] = useState<TranslationMode>('modern_id');
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Per-page generated AI overrides
  const [aiTranslations, setAiTranslations] = useState<Record<string, string>>({});
  const [aiHarakat, setAiHarakat] = useState<Record<string, string>>({});
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const palette = THEME_PALETTES[theme];

  // Auto-switch to 1-Up on narrow viewports so mobile feels native right away.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const apply = (matches: boolean): void => {
      if (matches) {
        setViewMode('1up');
        setFontSize(19);
      }
    };
    const raf = window.requestAnimationFrame(() => apply(mq.matches));
    const onChange = (e: MediaQueryListEvent): void => apply(e.matches);
    mq.addEventListener('change', onChange);
    return () => {
      window.cancelAnimationFrame(raf);
      mq.removeEventListener('change', onChange);
    };
  }, []);

  // Silent background prefetch for next pages in DB mode.
  useEffect(() => {
    if (payload.source !== 'database') return;
    const qs = new URLSearchParams({
      slug: book.slug,
      page: String(currentPageNum),
      volume: String(payload.page?.volumeNumber ?? 1),
    });
    void fetch(`/api/maktabah/prefetch?${qs.toString()}`).catch(() => undefined);
  }, [book.slug, currentPageNum, payload.page?.volumeNumber, payload.source]);

  // Compute RTL 2-Up spread: Right page = odd (e.g. 1, 3, 5), Left page = even (e.g. 2, 4, 6).
  const rightPageNum =
    viewMode === '2up'
      ? currentPageNum % 2 === 1
        ? currentPageNum
        : currentPageNum - 1
      : currentPageNum;
  const leftPageNum = viewMode === '2up' ? rightPageNum + 1 : null;

  const rightPage = pageMap.get(rightPageNum) ?? null;
  const leftPage = leftPageNum ? (pageMap.get(leftPageNum) ?? null) : null;
  const activePage = rightPage ?? payload.page;

  const goToPage = useCallback(
    (next: number) => {
      const clamped = Math.max(minPage, Math.min(maxPage, next));
      setCurrentPageNum(clamped);
      setAiNotice(null);
      if (viewMode === 'scroll') {
        const el = document.getElementById(`kitab-page-${clamped}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [maxPage, minPage, viewMode],
  );

  const stepPage = useCallback(
    (delta: number) => {
      const step = viewMode === '2up' ? 2 : 1;
      goToPage(currentPageNum + delta * step);
    },
    [currentPageNum, goToPage, viewMode],
  );

  // Keyboard navigation matching Arabic RTL book direction:
  // ArrowLeft = forward (next page), ArrowRight = backward (prev page).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent): void {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setFihrisOpen(false);
        setTranslateOpen(false);
      } else if (e.key === 'ArrowLeft') {
        stepPage(1);
      } else if (e.key === 'ArrowRight') {
        stepPage(-1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepPage]);

  function toggleFullscreen(): void {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true));
    } else {
      void document.exitFullscreen?.().then(() => setIsFullscreen(false));
    }
  }

  function handleCopyCitation(): void {
    if (!activePage) return;
    void navigator.clipboard.writeText(activePage.citationText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleGenerateTranslation(): Promise<void> {
    if (!activePage) return;
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await fetch('/api/maktabah/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: activePage.id,
          bookSlug: book.slug,
          textAr: activePage.matanAr
            ? `${activePage.matanAr}\n\n${activePage.syarahAr}`
            : activePage.syarahAr,
          style: transMode,
        }),
      });
      const json = (await res.json()) as { translatedText?: string; error?: string };
      if (!res.ok || !json.translatedText) {
        setAiNotice(json.error ?? 'Layanan terjemah AI belum dikonfigurasi.');
        return;
      }
      setAiTranslations((prev) => ({
        ...prev,
        [`${activePage.id}:${transMode}`]: json.translatedText ?? '',
      }));
    } catch {
      setAiNotice('Gagal menghubungi server terjemahan.');
    } finally {
      setAiBusy(false);
    }
  }

  async function handleGenerateHarakat(): Promise<void> {
    if (!activePage) return;
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await fetch('/api/maktabah/diacritize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: activePage.id,
          textAr: activePage.syarahAr,
        }),
      });
      const json = (await res.json()) as { diacritizedText?: string; error?: string };
      if (!res.ok || !json.diacritizedText) {
        setAiNotice(json.error ?? 'Layanan tasykil AI belum dikonfigurasi.');
        return;
      }
      setAiHarakat((prev) => ({ ...prev, [activePage.id]: json.diacritizedText ?? '' }));
      setShowHarakat(true);
    } catch {
      setAiNotice('Gagal menghubungi server tasykil.');
    } finally {
      setAiBusy(false);
    }
  }

  const activeTranslation = activePage
    ? (aiTranslations[`${activePage.id}:${transMode}`] ??
      (transMode === 'modern_id'
        ? activePage.cachedTranslationModern
        : activePage.cachedTranslationPesantren))
    : null;

  const canGoPrev = rightPageNum > minPage;
  const canGoNext = (viewMode === '2up' ? (leftPageNum ?? rightPageNum) : rightPageNum) < maxPage;

  return (
    <div className={`flex h-screen flex-col overflow-hidden transition-colors duration-300 ${palette.desk}`}>
      {/* Ultra-slim Top Chrome (Archive.org feel) */}
      <header className={`z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b px-3 sm:px-5 ${palette.bar} ${palette.barBorder}`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/kitab"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/15 hover:bg-white/10"
            aria-label="Kembali ke katalog kitab"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <span className="truncate font-serif text-sm font-semibold">{book.titleLatin}</span>
            <span
              lang="ar"
              dir="rtl"
              className={`font-arab hidden truncate text-sm lg:inline ${palette.barMuted}`}
            >
              {book.titleAr}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setShowHarakat((v) => !v)}
            className={`h-8 rounded-md border px-2.5 font-semibold transition ${
              showHarakat
                ? 'border-gold-400/70 bg-gold-500/20 text-gold-300'
                : 'border-white/15 hover:bg-white/10'
            }`}
          >
            {showHarakat ? 'Berharakat' : 'Gundul'}
          </button>

          <button
            type="button"
            onClick={() => setTranslateOpen((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-semibold transition ${
              translateOpen
                ? 'border-gold-400 bg-gold-500 text-emerald-950'
                : 'border-white/15 hover:bg-white/10'
            }`}
          >
            <Languages className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Terjemah</span>
          </button>

          <button
            type="button"
            onClick={() => setFihrisOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/15 px-2.5 font-semibold hover:bg-white/10"
          >
            <List className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fihris</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCitation}
            title="Salin sitasi akademis"
            aria-label="Salin sitasi akademis"
            className="hidden h-8 items-center gap-1 rounded-md border border-white/15 px-2.5 hover:bg-white/10 md:inline-flex"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="text-[11px]">{copied ? 'Tersalin' : 'Sitasi'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Layar Penuh"
            aria-label="Layar Penuh"
            className="hidden h-8 w-8 items-center justify-center rounded-md border border-white/15 hover:bg-white/10 md:inline-flex"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Physical Desk Canvas */}
      <main className="relative flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
        {/* Side Arrow Flippers (Desktop 2-Up / 1-Up) */}
        {viewMode !== 'scroll' ? (
          <>
            <button
              type="button"
              disabled={!canGoNext}
              onClick={() => stepPage(1)}
              aria-label="Halaman berikutnya (ke kiri)"
              title="Halaman berikutnya (←)"
              className="fixed top-1/2 left-3 z-20 hidden h-12 w-10 -translate-y-1/2 items-center justify-center rounded-md bg-black/35 text-white backdrop-blur-xs transition hover:bg-black/60 disabled:opacity-20 lg:flex"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={() => stepPage(-1)}
              aria-label="Halaman sebelumnya (ke kanan)"
              title="Halaman sebelumnya (→)"
              className="fixed top-1/2 right-3 z-20 hidden h-12 w-10 -translate-y-1/2 items-center justify-center rounded-md bg-black/35 text-white backdrop-blur-xs transition hover:bg-black/60 disabled:opacity-20 lg:flex"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        ) : null}

        {/* MODE: 2-UP AUTHENTIC OPEN BOOK SPREAD (RTL: Right = Odd, Left = Even) */}
        {viewMode === '2up' ? (
          <div className="mx-auto flex max-w-[1160px] items-stretch justify-center">
            <div className="relative grid w-full grid-cols-1 rounded-[3px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.42),0_0_0_1px_rgba(0,0,0,0.08)] lg:grid-cols-2">
              {/* Physical stacked paper edges illusion */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-1.5 inset-y-1 hidden w-1.5 rounded-r-[2px] bg-[repeating-linear-gradient(90deg,#e9e5db_0px,#d4cec2_1px,#f4f1ea_2px)] shadow-sm lg:block"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-1.5 inset-y-1 hidden w-1.5 rounded-l-[2px] bg-[repeating-linear-gradient(90deg,#e9e5db_0px,#d4cec2_1px,#f4f1ea_2px)] shadow-sm lg:block"
              />

              {/* LEFT SIDE = NEXT PAGE (even page in Arabic RTL book) */}
              <div className="order-2 lg:order-1">
                {leftPage ? (
                  <PrintedKitabSheet
                    bookTitleAr={book.titleAr}
                    authorNameAr={book.authorNameAr}
                    pageData={leftPage}
                    side="left"
                    palette={palette}
                    showHarakat={showHarakat}
                    diacritizedOverride={aiHarakat[leftPage.id]}
                    fontSize={fontSize}
                    fixedAspect
                  />
                ) : (
                  <div
                    className={`flex h-full min-h-[640px] flex-col items-center justify-center rounded-l-[2px] p-10 text-center ${palette.paper} ${palette.paperMuted}`}
                  >
                    <BookOpen className="mb-3 h-10 w-10 opacity-30" />
                    <p className="font-arab text-lg" lang="ar" dir="rtl">
                      نهاية الجزء المتاح
                    </p>
                    <p className="mt-1 text-xs opacity-70">Akhir halaman yang tersedia</p>
                  </div>
                )}
              </div>

              {/* RIGHT SIDE = CURRENT ODD PAGE (e.g. page 1, 3, 5 in Arabic RTL book) */}
              <div className="order-1 lg:order-2">
                {rightPage ? (
                  <PrintedKitabSheet
                    bookTitleAr={book.titleAr}
                    authorNameAr={book.authorNameAr}
                    pageData={rightPage}
                    side="right"
                    palette={palette}
                    showHarakat={showHarakat}
                    diacritizedOverride={aiHarakat[rightPage.id]}
                    fontSize={fontSize}
                    fixedAspect
                  />
                ) : (
                  <div className={`flex min-h-[640px] items-center justify-center ${palette.paper}`}>
                    <p className="text-sm opacity-60">Halaman tidak ditemukan.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* MODE: 1-UP SINGLE BOOK PAGE */}
        {viewMode === '1up' ? (
          <div className="mx-auto max-w-[680px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.42),0_0_0_1px_rgba(0,0,0,0.08)]">
            {activePage ? (
              <PrintedKitabSheet
                bookTitleAr={book.titleAr}
                authorNameAr={book.authorNameAr}
                pageData={activePage}
                side="single"
                palette={palette}
                showHarakat={showHarakat}
                diacritizedOverride={aiHarakat[activePage.id]}
                fontSize={fontSize}
                fixedAspect
              />
            ) : (
              <div className={`p-16 text-center ${palette.paper}`}>Halaman belum tersedia.</div>
            )}
          </div>
        ) : null}

        {/* MODE: CONTINUOUS VERTICAL SCROLL */}
        {viewMode === 'scroll' ? (
          <div className="mx-auto max-w-[700px] space-y-6 pb-8">
            {sortedPages.map((pg) => (
              <div
                key={pg.id}
                id={`kitab-page-${pg.pageNumber}`}
                className="shadow-[0_18px_40px_-14px_rgba(0,0,0,0.38),0_0_0_1px_rgba(0,0,0,0.08)]"
              >
                <PrintedKitabSheet
                  bookTitleAr={book.titleAr}
                  authorNameAr={book.authorNameAr}
                  pageData={pg}
                  side="single"
                  palette={palette}
                  showHarakat={showHarakat}
                  diacritizedOverride={aiHarakat[pg.id]}
                  fontSize={fontSize}
                  fixedAspect={false}
                />
              </div>
            ))}
          </div>
        ) : null}
      </main>

      {/* Bottom Archive.org-Style Scrubber & View Mode Bar */}
      <footer
        className={`z-30 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-3 py-2 text-xs sm:px-5 ${palette.bar} ${palette.barBorder}`}
      >
        {/* Page Indicator */}
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className={palette.barMuted}>Halaman</span>
          <strong className="text-white">
            {viewMode === '2up' && leftPageNum && leftPageNum <= maxPage
              ? `${rightPageNum}–${leftPageNum}`
              : currentPageNum}
          </strong>
          <span className={palette.barMuted}>/ {maxPage}</span>
        </div>

        {/* Scrubber Slider (RTL-friendly feel) */}
        <div className="flex min-w-[140px] flex-1 items-center gap-2 sm:max-w-[460px]">
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => stepPage(1)}
            aria-label="Halaman berikutnya"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <input
            type="range"
            min={minPage}
            max={maxPage}
            value={currentPageNum}
            onChange={(e) => goToPage(Number(e.target.value))}
            aria-label="Geser halaman kitab"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/25 accent-[#d4b062]"
          />

          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => stepPage(-1)}
            aria-label="Halaman sebelumnya"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* View Mode + Zoom + Paper Theme */}
        <div className="flex items-center gap-2">
          {/* 1-Up / 2-Up / Scroll */}
          <div className="flex items-center rounded-md border border-white/15 p-0.5">
            {(
              [
                { id: '1up', label: '1 Hal', icon: FileText },
                { id: '2up', label: '2 Hal', icon: BookOpen },
                { id: 'scroll', label: 'Scroll', icon: ScrollText },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  title={m.label}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10.5px] font-semibold transition ${
                    viewMode === m.id ? 'bg-gold-500 text-emerald-950' : 'hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden md:inline">{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Font Size Zoom */}
          <div className="hidden items-center rounded-md border border-white/15 px-1 sm:flex">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(15, s - 1))}
              className="inline-flex h-7 w-6 items-center justify-center hover:text-gold-300"
              aria-label="Perkecil teks"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="px-1 text-[10px] font-semibold">{fontSize}</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(30, s + 1))}
              className="inline-flex h-7 w-6 items-center justify-center hover:text-gold-300"
              aria-label="Perbesar teks"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          {/* Paper Theme Swatches */}
          <div className="flex items-center gap-1 rounded-md border border-white/15 px-1.5 py-1">
            {(
              [
                { id: 'white', label: 'Putih', cls: 'bg-white' },
                { id: 'cream', label: 'Krem', cls: 'bg-[#f4e8ca]' },
                { id: 'dark', label: 'Malam', cls: 'bg-[#1a2420]' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                title={`Tema ${t.label}`}
                aria-label={`Tema ${t.label}`}
                className={`h-4 w-4 rounded-full border border-white/30 ${t.cls} ${
                  theme === t.id ? 'ring-2 ring-gold-400 ring-offset-1 ring-offset-[#222]' : ''
                }`}
              />
            ))}
          </div>
        </div>
      </footer>

      {/* Slide-over Fihris Drawer (RTL Right) */}
      {fihrisOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs"
          onClick={() => setFihrisOpen(false)}
        >
          <aside
            className={`absolute inset-y-0 right-0 flex w-[min(360px,88vw)] flex-col border-l p-5 shadow-2xl ${palette.paper} ${palette.paperText} ${palette.rule}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`mb-4 flex items-center justify-between border-b pb-3 ${palette.rule}`}>
              <h2 className="font-arab text-xl font-bold" lang="ar" dir="rtl">
                فهرس الكتاب
              </h2>
              <button
                type="button"
                onClick={() => setFihrisOpen(false)}
                className="rounded-md p-1.5 hover:bg-black/10"
                aria-label="Tutup daftar isi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto">
              {toc.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    goToPage(item.pageNumber);
                    setFihrisOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-right text-sm transition hover:border-gold-500 ${
                    currentPageNum === item.pageNumber
                      ? 'border-emerald-700 bg-emerald-soft/45'
                      : palette.rule
                  }`}
                >
                  <span lang="ar" dir="rtl" className="font-arab flex-1 font-semibold">
                    {item.titleAr}
                  </span>
                  <span className={`shrink-0 text-xs ${palette.paperMuted}`}>
                    ص {toArabicIndicNumber(item.pageNumber)}
                  </span>
                </button>
              ))}
            </div>
          </aside>
        </div>
      ) : null}

      {/* Slide-over Translation Drawer (Left on Desktop / Bottom Sheet on Mobile) */}
      {translateOpen && activePage ? (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs"
          onClick={() => setTranslateOpen(false)}
        >
          <aside
            className={`absolute right-0 bottom-0 left-0 flex max-h-[75vh] flex-col rounded-t-2xl border-t p-5 shadow-2xl md:inset-y-0 md:right-auto md:max-h-full md:w-[390px] md:rounded-none md:border-t-0 md:border-r ${palette.paper} ${palette.paperText} ${palette.rule}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Languages className="h-4 w-4 text-gold-600" />
                <h2 className="font-serif text-lg font-semibold">
                  Terjemah · Hlm {activePage.pageNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTranslateOpen(false)}
                className="rounded-md p-1.5 hover:bg-black/10"
                aria-label="Tutup terjemah"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className={`mb-4 grid grid-cols-2 gap-1 rounded-lg border p-1 text-xs ${palette.rule}`}>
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

            <div className="flex-1 overflow-y-auto">
              {activeTranslation ? (
                <div className="space-y-3 text-sm leading-[1.85]">
                  <p>{activeTranslation}</p>
                  <p className={`text-[10.5px] ${palette.paperMuted}`}>
                    Diambil dari cache pustaka Nahdlatut Turats (gratis dibaca publik).
                  </p>
                </div>
              ) : (
                <div className="space-y-3 py-6 text-center text-xs">
                  <p className={palette.paperMuted}>
                    Belum ada terjemahan{' '}
                    <strong>{transMode === 'modern_id' ? 'Ilmiah Modern' : 'Pesantren'}</strong>{' '}
                    untuk halaman {activePage.pageNumber}.
                  </p>
                  {isAuthenticated ? (
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        disabled={aiBusy}
                        onClick={() => void handleGenerateTranslation()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-900 px-5 font-semibold text-parchment-50 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {aiBusy ? 'Menerjemahkan…' : 'Terjemahkan AI'}
                      </button>
                      <button
                        type="button"
                        disabled={aiBusy}
                        onClick={() => void handleGenerateHarakat()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-800 px-4 font-semibold text-emerald-800 disabled:opacity-50"
                      >
                        Generate Harakat
                      </button>
                    </div>
                  ) : (
                    <Link
                      href="/login"
                      className="inline-flex h-9 items-center rounded-full border border-emerald-800 px-5 font-semibold text-emerald-800"
                    >
                      Masuk untuk Generate Terjemah AI
                    </Link>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
