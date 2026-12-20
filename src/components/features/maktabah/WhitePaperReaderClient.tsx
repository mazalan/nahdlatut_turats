'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  Check,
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
import {
  hasDistinctLatinTitle,
  isArabicDominant,
  parseBookInfoAr,
} from '@/lib/maktabah/info-parser';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import type { BookReaderPayload, ReaderPageData, ReaderTocItem } from '@/lib/maktabah/reader-service';
import {
  buildCleanPageCopyText,
  parseKitabPageBlocks,
  tokenizeKitabInline,
  type KitabInlineSegment,
  type TypesetterTocHint,
} from '@/lib/maktabah/typesetter';
import { BookCover } from './BookCover';
import { FihrisTreePanel } from './FihrisTreePanel';
import {
  BasmalahHeader,
  ChapterCartouche,
  ChapterDividerPage,
  SectionHeading,
} from './ZukhrufHeading';

type ReaderTheme = 'white' | 'cream' | 'dark';
type ViewMode = '2up' | '1up' | 'scroll';
type TranslationMode = 'modern_id' | 'tahqiq_pesantren';

interface PageTurnAnimation {
  id: number;
  dir: 'next' | 'prev' | 'cover-open';
  fromCursor: number;
  toCursor: number;
}

interface ThemePalette {
  desk: string;
  bar: string;
  barBorder: string;
  barMuted: string;
  paper: string;
  paperText: string;
  paperMuted: string;
  rule: string;
  matanText: string;
  dockBg: string;
  dockBorder: string;
}

const THEME_PALETTES: Readonly<Record<ReaderTheme, ThemePalette>> = {
  white: {
    desk: 'bg-[#dad7d0]',
    bar: 'bg-[#202322] text-[#f2f0eb]',
    barBorder: 'border-[#383c3a]',
    barMuted: 'text-[#a5a9a6]',
    paper: 'bg-[#ffffff]',
    paperText: 'text-[#1c1b18]',
    paperMuted: 'text-[#55524b]',
    rule: 'border-[#2f2d28]/30',
    matanText: 'text-[#0e0d0b]',
    dockBg: 'bg-[#f8f6f1]',
    dockBorder: 'border-[#cdc7ba]',
  },
  cream: {
    desk: 'bg-[#cfc6b2]',
    bar: 'bg-[#242018] text-[#f5efe2]',
    barBorder: 'border-[#403729]',
    barMuted: 'text-[#b5aa94]',
    paper: 'bg-[#faf4e4]',
    paperText: 'text-[#241e15]',
    paperMuted: 'text-[#685b47]',
    rule: 'border-[#5a4a30]/35',
    matanText: 'text-[#14100a]',
    dockBg: 'bg-[#f2e9d4]',
    dockBorder: 'border-[#cbbca0]',
  },
  dark: {
    desk: 'bg-[#090c0a]',
    bar: 'bg-[#121614] text-[#e7e2d6]',
    barBorder: 'border-[#28312c]',
    barMuted: 'text-[#8e9892]',
    paper: 'bg-[#161c19]',
    paperText: 'text-[#e8e2d5]',
    paperMuted: 'text-[#9aa59f]',
    rule: 'border-[#b99b56]/30',
    matanText: 'text-[#f6f1e5]',
    dockBg: 'bg-[#121815]',
    dockBorder: 'border-[#2a3630]',
  },
};

function renderInlineSegments(
  segments: readonly KitabInlineSegment[],
  palette: ThemePalette,
  theme: ReaderTheme,
): React.ReactNode {
  const quranClass =
    theme === 'dark'
      ? 'font-semibold text-[#e6c884]'
      : theme === 'cream'
        ? 'font-semibold text-[#0d503c]'
        : 'font-semibold text-[#0f543f]';

  return segments.map((seg, idx) => {
    if (seg.type === 'footnote_ref') {
      return (
        <sup key={idx} className="mx-0.5 text-[0.62em] font-semibold opacity-80">
          {seg.content}
        </sup>
      );
    }
    if (seg.type === 'quran') {
      return (
        <span key={idx} className={quranClass}>
          {seg.content}
        </span>
      );
    }
    if (seg.type === 'mamzuj') {
      return (
        <strong key={idx} className={`font-bold ${palette.matanText}`}>
          {seg.content}
        </strong>
      );
    }
    if (seg.type === 'hadith_quote') {
      return (
        <span key={idx} className={`font-medium ${palette.matanText}`}>
          {seg.content}
        </span>
      );
    }
    return <Fragment key={idx}>{seg.content}</Fragment>;
  });
}

interface PrintedKitabSheetProps {
  bookTitleAr: string;
  authorNameAr: string;
  pageData: ReaderPageData;
  side: 'right' | 'left' | 'single';
  palette: ThemePalette;
  theme: ReaderTheme;
  tocForPage?: readonly TypesetterTocHint[];
  showHarakat: boolean;
  diacritizedOverride?: string | null;
  fontSize: number;
  fitViewport: boolean;
  isPageCopied?: boolean;
  onCopyPageText?: (pageData: ReaderPageData) => void;
}

function PrintedKitabSheet({
  bookTitleAr,
  authorNameAr,
  pageData,
  side,
  palette,
  theme,
  tocForPage = [],
  showHarakat,
  diacritizedOverride,
  fontSize,
  fitViewport,
  isPageCopied = false,
  onCopyPageText,
}: PrintedKitabSheetProps) {
  const isLeftPage = side === 'left';
  const matanRaw = pageData.matanAr;
  const syarahRaw = diacritizedOverride ?? pageData.bodyDiacritizedAr ?? pageData.syarahAr;
  const footnotesRaw = pageData.footnotesAr;

  const matan = matanRaw ? (showHarakat ? matanRaw : stripArabicDiacritics(matanRaw)) : null;
  const syarah = showHarakat ? syarahRaw : stripArabicDiacritics(pageData.syarahAr);
  const footnotes = footnotesRaw
    ? showHarakat
      ? footnotesRaw
      : stripArabicDiacritics(footnotesRaw)
    : null;

  const blocks = useMemo(
    () => parseKitabPageBlocks(syarah, tocForPage),
    [syarah, tocForPage],
  );

  const isDividerOnly = !matan && blocks.length === 1 && blocks[0]?.type === 'chapter_divider_page';

  const footnoteLines = footnotes
    ? footnotes
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  const quranVerseColor =
    theme === 'dark'
      ? 'text-[#e8ca85]'
      : theme === 'cream'
        ? 'text-[#0d503c]'
        : 'text-[#0f543f]';

  const spineShadow =
    side === 'right'
      ? 'shadow-[inset_20px_0_26px_-18px_rgba(0,0,0,0.22)]'
      : side === 'left'
        ? 'shadow-[inset_-20px_0_26px_-18px_rgba(0,0,0,0.22)]'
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
      className={`group/sheet relative flex w-full flex-col overflow-y-auto rounded-[2px] px-6 py-5 sm:px-9 sm:py-6 md:px-10 md:py-7 ${palette.paper} ${palette.paperText} ${spineShadow} ${sideBorder} ${
        fitViewport ? 'h-full max-h-[calc(100dvh-132px)]' : 'h-full min-h-[540px]'
      }`}
    >
      {/* Classical Tarwisah (Running Header) */}
      <header className={`mb-4 flex shrink-0 items-center justify-between border-b pb-2 ${palette.rule}`}>
        <span className={`font-arab text-[14px] font-semibold leading-none ${palette.paperMuted}`}>
          {toArabicIndicNumber(pageData.pageNumber)}
        </span>

        <span
          className={`font-arab px-2 text-center text-[13.5px] leading-none tracking-wide ${palette.paperMuted}`}
        >
          {isLeftPage ? authorNameAr : `﴿ ${bookTitleAr} ﴾`}
        </span>

        {onCopyPageText ? (
          <button
            type="button"
            dir="ltr"
            onClick={() => onCopyPageText(pageData)}
            title="Salin teks halaman bersih"
            aria-label={`Salin teks halaman ${pageData.pageNumber}`}
            className={`inline-flex h-6 items-center gap-1 rounded px-1.5 text-[10px] font-medium transition hover:bg-black/5 ${palette.paperMuted} opacity-75 hover:opacity-100`}
          >
            {isPageCopied ? (
              <Check className="h-3 w-3 text-emerald-700" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
        ) : (
          <span className="w-6 text-left text-[11px] opacity-0" aria-hidden="true">
            {toArabicIndicNumber(pageData.pageNumber)}
          </span>
        )}
      </header>

      {/* Main Typeset Column */}
      <div className="flex flex-1 flex-col">
        {matan ? (
          <section aria-label="Matan">
            <p
              style={{ fontSize: `${Math.round(fontSize * 1.1)}px` }}
              className={`font-arab text-justify leading-[1.95] font-semibold ${palette.matanText}`}
            >
              {renderInlineSegments(tokenizeKitabInline(matan), palette, theme)}
            </p>
            <div className={`mx-auto my-3.5 w-[44%] border-t ${palette.rule}`} />
          </section>
        ) : null}

        <section
          aria-label="Syarah"
          className={isDividerOnly ? 'flex flex-1 flex-col justify-center' : 'space-y-2.5'}
        >
          {blocks.map((block, idx) => {
            if (block.type === 'chapter_divider_page') {
              return (
                <ChapterDividerPage
                  key={idx}
                  title={block.title}
                  subtitle={block.subtitle}
                  fontSize={fontSize}
                  colors={palette}
                />
              );
            }
            if (block.type === 'basmalah') {
              return (
                <BasmalahHeader
                  key={idx}
                  text={block.text}
                  fontSize={fontSize}
                  colors={palette}
                />
              );
            }
            if (block.type === 'chapter_title') {
              return (
                <ChapterCartouche
                  key={idx}
                  title={block.title}
                  fontSize={fontSize}
                  colors={palette}
                />
              );
            }
            if (block.type === 'section_title') {
              return (
                <SectionHeading
                  key={idx}
                  title={block.title}
                  fontSize={fontSize}
                  colors={palette}
                />
              );
            }
            if (block.type === 'quran_verse') {
              return (
                <blockquote
                  key={idx}
                  className="my-3 rounded-sm border-y border-[#b89242]/30 bg-[#b89242]/[0.04] px-4 py-2.5 text-center"
                >
                  <p
                    style={{ fontSize: `${Math.round(fontSize * 1.08)}px` }}
                    className={`font-arab font-semibold leading-[2.05] ${quranVerseColor}`}
                  >
                    {block.text}
                  </p>
                  {block.reference ? (
                    <cite className={`font-arab mt-0.5 block text-[12px] not-italic ${palette.paperMuted}`}>
                      {block.reference}
                    </cite>
                  ) : null}
                </blockquote>
              );
            }
            return (
              <p
                key={idx}
                style={{ fontSize: `${fontSize}px`, textIndent: '1.5em' }}
                className="font-arab text-justify leading-[2.04]"
              >
                {renderInlineSegments(block.segments, palette, theme)}
              </p>
            );
          })}
        </section>

        {footnoteLines.length > 0 ? (
          <footer aria-label="Hasyiyah" className="mt-auto pt-5">
            <div className={`mb-2 w-[34%] border-t ${palette.rule}`} />
            <div className="space-y-1">
              {footnoteLines.map((line, idx) => (
                <p
                  key={idx}
                  style={{ fontSize: `${Math.max(11, Math.round(fontSize * 0.72))}px` }}
                  className={`font-arab text-justify leading-[1.72] ${palette.paperMuted}`}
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

interface BookInfoSheetProps {
  book: BookReaderPayload['book'];
  toc: ReaderTocItem[];
  palette: ThemePalette;
  onStartReading: () => void;
  onJumpPage: (pageNumber: number) => void;
  fitViewport: boolean;
}

function BookInfoSheet({
  book,
  toc,
  palette,
  onStartReading,
  onJumpPage,
  fitViewport,
}: BookInfoSheetProps) {
  const showLatinSubtitle = hasDistinctLatinTitle(book.titleAr, book.titleLatin);
  const authorIsArabic = isArabicDominant(book.authorNameAr);
  const parsedInfo = useMemo(() => parseBookInfoAr(book.bookInfoAr), [book.bookInfoAr]);

  // Filter out duplicated Title & Author rows from raw bibliography cards since shown prominently in header
  const detailRows = useMemo(
    () => parsedInfo.filter((e) => e.key !== 'title' && e.key !== 'author'),
    [parsedInfo],
  );

  // Pick up to 5 top-level chapters for quick preview jump
  const chapterPreview = useMemo(() => {
    const levelOne = toc.filter((t) => t.level <= 1);
    const source = levelOne.length > 0 ? levelOne : toc;
    return source.slice(0, 5);
  }, [toc]);

  const maxVisibleVolChips = 24;
  const volumeNumbers =
    book.totalVolumes > 1
      ? Array.from({ length: Math.min(book.totalVolumes, maxVisibleVolChips) }, (_, i) => i + 1)
      : [];

  return (
    <article
      aria-label="Informasi Kitab"
      className={`relative flex w-full flex-col overflow-y-auto rounded-[2px] px-5 py-5 sm:px-8 sm:py-6 ${palette.paper} ${palette.paperText} ${
        fitViewport ? 'h-full max-h-[calc(100dvh-132px)]' : 'h-full min-h-[540px]'
      }`}
    >
      {/* Classic double-line ornamental frame */}
      <div className={`flex flex-1 flex-col justify-between gap-4 border-4 border-double p-5 sm:p-6 ${palette.rule}`}>
        {/* Ornamental Header & Title Medallion */}
        <header className="text-center">
          <div className="mb-2 flex items-center justify-center gap-2">
            <span className={`h-px w-8 border-t ${palette.rule}`} />
            <p className={`font-arab text-xs font-semibold tracking-wide ${palette.paperMuted}`}>
              بِطَاقَةُ الْكِتَابِ · IDENTITAS KITAB
            </p>
            <span className={`h-px w-8 border-t ${palette.rule}`} />
          </div>

          <h1
            lang="ar"
            dir="rtl"
            className={`font-arab mt-1 text-2xl font-bold leading-[1.6] sm:text-[28px] ${palette.matanText}`}
          >
            {book.titleAr}
          </h1>

          {showLatinSubtitle ? (
            <p className="font-serif mt-1 text-base font-semibold sm:text-lg">
              {book.titleLatin}
            </p>
          ) : null}

          <div className={`mx-auto my-2.5 w-24 border-t ${palette.rule}`} />

          <p
            lang={authorIsArabic ? 'ar' : undefined}
            dir={authorIsArabic ? 'rtl' : undefined}
            className={`${authorIsArabic ? 'font-arab text-[17px]' : 'text-sm font-medium'} ${palette.paperMuted}`}
          >
            تأليف: {book.authorNameAr}
          </p>
          {hasDistinctLatinTitle(book.authorNameAr, book.authorNameLatin) ? (
            <p className={`mt-0.5 text-xs ${palette.paperMuted}`}>{book.authorNameLatin}</p>
          ) : null}
        </header>

        {/* Compact Stats Strip */}
        <dl className={`grid grid-cols-2 gap-2 rounded-sm border px-3 py-2.5 text-center text-[11px] sm:grid-cols-4 ${palette.rule}`}>
          <div>
            <dt className={`text-[9.5px] uppercase tracking-wider ${palette.paperMuted}`}>Disiplin</dt>
            <dd className="mt-0.5 font-semibold">{book.categoryNameId}</dd>
          </div>
          <div>
            <dt className={`text-[9.5px] uppercase tracking-wider ${palette.paperMuted}`}>Jilid</dt>
            <dd className="mt-0.5 font-semibold">{book.totalVolumes} Jilid</dd>
          </div>
          <div>
            <dt className={`text-[9.5px] uppercase tracking-wider ${palette.paperMuted}`}>Halaman</dt>
            <dd className="mt-0.5 font-semibold">{book.totalPages.toLocaleString('id-ID')} hlm</dd>
          </div>
          <div>
            <dt className={`text-[9.5px] uppercase tracking-wider ${palette.paperMuted}`}>Fihris</dt>
            <dd className="mt-0.5 font-semibold">{toc.length} Bab</dd>
          </div>
        </dl>

        {/* Structured RTL Bibliography Rows (from Turath/Shamela meta.info) */}
        {detailRows.length > 0 ? (
          <section aria-label="Data Bibliografi" className="space-y-2">
            {detailRows.map((entry, idx) => (
              <div
                key={`${entry.key}-${idx}`}
                dir="rtl"
                className={`rounded-sm border px-3.5 py-2 text-right ${palette.rule} ${
                  entry.key === 'note' ? 'bg-gold-500/8' : ''
                }`}
              >
                <div className="mb-0.5 flex flex-wrap items-center justify-between gap-2">
                  <span lang="ar" className={`font-arab text-[12px] font-bold ${palette.matanText}`}>
                    {entry.labelAr}
                  </span>
                  <span dir="ltr" className={`text-[10px] font-medium uppercase tracking-wider ${palette.paperMuted}`}>
                    {entry.labelId}
                  </span>
                </div>
                <p
                  lang={isArabicDominant(entry.value) ? 'ar' : undefined}
                  className={`whitespace-pre-line ${
                    isArabicDominant(entry.value)
                      ? 'font-arab text-[14.5px] leading-[1.75]'
                      : 'text-xs leading-relaxed'
                  }`}
                >
                  {entry.value}
                </p>
                {entry.url ? (
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    dir="ltr"
                    className="mt-1 inline-block text-[11px] font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                  >
                    {entry.url}
                  </a>
                ) : null}
              </div>
            ))}
          </section>
        ) : (
          <dl className={`grid grid-cols-1 gap-2 rounded-sm border p-3.5 text-xs sm:grid-cols-2 ${palette.rule}`}>
            <div>
              <dt className={`text-[10px] uppercase tracking-wider ${palette.paperMuted}`}>
                Edisi / Tahqiq
              </dt>
              <dd className="mt-0.5 font-semibold">{book.editionInfo ?? 'Edisi Digital Turats'}</dd>
            </div>
            <div>
              <dt className={`text-[10px] uppercase tracking-wider ${palette.paperMuted}`}>
                Status Arsip
              </dt>
              <dd className="mt-0.5 font-semibold">
                {book.syncStatus === 'complete' ? 'Tersedia Lengkap' : 'Sebagian Tersimpan (Otomatis)'}
              </dd>
            </div>
          </dl>
        )}

        {/* Clickable Volume Jump Chips */}
        {volumeNumbers.length > 0 ? (
          <section aria-label="Pilih Jilid" className="text-center">
            <p className={`mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] ${palette.paperMuted}`}>
              Loncat ke Jilid / Juz
            </p>
            <div dir="rtl" className="flex flex-wrap items-center justify-center gap-1.5">
              {volumeNumbers.map((vol) => (
                <Link
                  key={vol}
                  href={`/kitab/${book.slug}?v=${vol}&p=1`}
                  className={`font-arab inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-semibold transition hover:border-gold-500 hover:bg-gold-500/15 ${palette.rule}`}
                >
                  ج {toArabicIndicNumber(vol)}
                </Link>
              ))}
              {book.totalVolumes > maxVisibleVolChips ? (
                <span className={`px-2 text-[11px] ${palette.paperMuted}`}>
                  +{book.totalVolumes - maxVisibleVolChips} ج
                </span>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* Top Main Chapters Preview */}
        {chapterPreview.length > 0 ? (
          <section aria-label="Daftar Bab Utama">
            <p className={`mb-1.5 text-center text-[10px] font-semibold uppercase tracking-[0.16em] ${palette.paperMuted}`}>
              Ikhtisar Bab Utama
            </p>
            <ul className={`divide-y rounded-sm border ${palette.rule}`}>
              {chapterPreview.map((ch) => (
                <li key={ch.id}>
                  <button
                    type="button"
                    onClick={() => onJumpPage(ch.pageNumber)}
                    dir="rtl"
                    className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-right transition hover:bg-gold-500/10"
                  >
                    <span lang="ar" className="font-arab truncate text-[14px] font-medium">
                      {ch.titleAr}
                    </span>
                    <span className={`font-arab shrink-0 text-[12px] ${palette.paperMuted}`}>
                      ص {toArabicIndicNumber(ch.pageNumber)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <footer className="flex flex-col items-center gap-2 pt-1 text-center">
          <button
            type="button"
            onClick={onStartReading}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-900 px-6 text-xs font-semibold text-parchment-50 shadow-sm transition hover:bg-emerald-800 active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" />
            Mulai Membaca Isi Kitab
          </button>
        </footer>
      </div>
    </article>
  );
}

interface WhitePaperReaderClientProps {
  payload: BookReaderPayload;
  isAuthenticated?: boolean;
  startAtCover?: boolean;
}

export function WhitePaperReaderClient({
  payload,
  isAuthenticated = false,
  startAtCover = true,
}: WhitePaperReaderClientProps) {
  const { book, toc } = payload;

  const tocByPage = useMemo(() => {
    const map = new Map<number, TypesetterTocHint[]>();
    for (const item of toc) {
      const list = map.get(item.pageNumber) ?? [];
      list.push({ titleAr: item.titleAr, level: item.level });
      map.set(item.pageNumber, list);
    }
    return map;
  }, [toc]);

  const [livePages, setLivePages] = useState<Map<number, ReaderPageData>>(() => {
    const map = new Map<number, ReaderPageData>();
    for (const p of payload.allPages) {
      map.set(p.pageNumber, p);
    }
    if (payload.page) {
      map.set(payload.page.pageNumber, payload.page);
    }
    return map;
  });
  const [loadingPageNums, setLoadingPageNums] = useState<number[]>([]);
  const fetchedRef = useRef<Set<number>>(new Set(livePages.keys()));

  const pageMap = livePages;

  const sortedPages = useMemo(
    () => Array.from(pageMap.values()).sort((a, b) => a.pageNumber - b.pageNumber),
    [pageMap],
  );

  const minPage = 1;
  const maxPage = Math.max(book.totalPages, sortedPages[sortedPages.length - 1]?.pageNumber ?? 1);

  // Virtual cursor: 0 = Cover Depan, 1 = Halaman Informasi Kitab, 2..maxPage+1 = Isi Kitab (page = cursor - 1)
  const maxCursor = maxPage + 1;
  const initialCursor = startAtCover ? 0 : (payload.page?.pageNumber ?? 1) + 1;

  const [cursor, setCursor] = useState<number>(initialCursor);
  const [turnAnim, setTurnAnim] = useState<PageTurnAnimation | null>(null);
  const turnTimerRef = useRef<number | null>(null);
  const turnIdRef = useRef(0);
  const [viewMode, setViewMode] = useState<ViewMode>('2up');
  const [theme, setTheme] = useState<ReaderTheme>('white');
  const [showHarakat, setShowHarakat] = useState(true);
  const [fontSize, setFontSize] = useState(17);
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [zoomHudVisible, setZoomHudVisible] = useState(false);
  const [fihrisOpen, setFihrisOpen] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [transMode, setTransMode] = useState<TranslationMode>('modern_id');
  const [copied, setCopied] = useState(false);
  const [copiedTextKey, setCopiedTextKey] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const scrollStripRef = useRef<HTMLDivElement | null>(null);
  const userPickedModeRef = useRef(false);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const zoomHudTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);

  const clampZoom = (val: number): number => Math.round(Math.max(0.7, Math.min(2.2, val)) * 100) / 100;

  const updateCanvasZoom = useCallback((next: number | ((prev: number) => number)) => {
    setCanvasZoom((prev) => {
      const raw = typeof next === 'function' ? next(prev) : next;
      return clampZoom(raw);
    });
    setZoomHudVisible(true);
    if (zoomHudTimerRef.current !== null) {
      window.clearTimeout(zoomHudTimerRef.current);
    }
    zoomHudTimerRef.current = window.setTimeout(() => {
      setZoomHudVisible(false);
      zoomHudTimerRef.current = null;
    }, 950);
  }, []);

  const handleTouchStartZoom = (e: React.TouchEvent<HTMLElement>): void => {
    if (e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      if (!t0 || !t1) return;
      pinchStartDistRef.current = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      pinchStartZoomRef.current = canvasZoom;
      return;
    }
    if (e.touches.length === 1) {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input')) return;
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        updateCanvasZoom((prev) => (prev > 1.15 ? 1 : 1.45));
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
      }
    }
  };

  const handleTouchMoveZoom = (e: React.TouchEvent<HTMLElement>): void => {
    if (e.touches.length !== 2 || pinchStartDistRef.current === null) return;
    const t0 = e.touches[0];
    const t1 = e.touches[1];
    if (!t0 || !t1) return;
    const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    if (pinchStartDistRef.current > 0) {
      const ratio = dist / pinchStartDistRef.current;
      updateCanvasZoom(pinchStartZoomRef.current * ratio);
    }
  };

  const handleTouchEndZoom = (): void => {
    pinchStartDistRef.current = null;
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLElement>): void => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      updateCanvasZoom((prev) => prev + delta);
    }
  };

  const [aiTranslations, setAiTranslations] = useState<Record<string, string>>({});
  const [aiHarakat, setAiHarakat] = useState<Record<string, string>>({});
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const palette = THEME_PALETTES[theme];

  // Auto-adapt layout cleanly for Phone Portrait, Tablet Portrait, Tablet Landscape & Desktop.
  useEffect(() => {
    const mqLandscapeWide = window.matchMedia('(min-width: 900px) and (orientation: landscape)');
    const mqCompact = window.matchMedia('(max-width: 639px)');
    const mqTablet = window.matchMedia('(min-width: 640px) and (max-width: 1180px)');

    const applyLayout = (): void => {
      if (!userPickedModeRef.current) {
        setViewMode(mqLandscapeWide.matches ? '2up' : '1up');
      }
      if (mqCompact.matches) {
        setFontSize(15);
      } else if (mqTablet.matches) {
        setFontSize(mqLandscapeWide.matches ? 16 : 18);
      } else {
        setFontSize(17);
      }
    };

    const raf = window.requestAnimationFrame(applyLayout);
    mqLandscapeWide.addEventListener('change', applyLayout);
    mqCompact.addEventListener('change', applyLayout);
    mqTablet.addEventListener('change', applyLayout);
    return () => {
      window.cancelAnimationFrame(raf);
      mqLandscapeWide.removeEventListener('change', applyLayout);
      mqCompact.removeEventListener('change', applyLayout);
      mqTablet.removeEventListener('change', applyLayout);
    };
  }, []);

  const currentContentPageNum = cursor >= 2 ? cursor - 1 : minPage;
  const queryClient = useQueryClient();

  // Invisible TanStack Query Sliding-Window Background Hydration:
  // Even while user admires Cover/Info (cursor 0..1), silently downloads pages 1..6!
  // While reading page N, keeps N..N+5 warm in browser memory & PostgreSQL (0ms flips!).
  useEffect(() => {
    if (payload.source !== 'database') return;
    const volumeNum = payload.page?.volumeNumber ?? 1;

    const priorityPages: number[] =
      cursor < 2
        ? [1, 2]
        : viewMode === '2up'
          ? [
              currentContentPageNum % 2 === 1 ? currentContentPageNum : currentContentPageNum - 1,
              (currentContentPageNum % 2 === 1 ? currentContentPageNum : currentContentPageNum - 1) + 1,
            ]
          : [currentContentPageNum];

    const lookAheadBase = cursor < 2 ? 3 : (priorityPages[priorityPages.length - 1] ?? currentContentPageNum) + 1;
    const backgroundWindow = [
      lookAheadBase,
      lookAheadBase + 1,
      lookAheadBase + 2,
      lookAheadBase + 3,
    ].filter((p) => p >= 1 && p <= maxPage);

    const missingPriority = priorityPages.filter(
      (p) => p >= 1 && p <= maxPage && !fetchedRef.current.has(p),
    );
    const missingBg = backgroundWindow.filter((p) => !fetchedRef.current.has(p));

    const fetchViaQuery = async (pageNum: number): Promise<ReaderPageData | null> => {
      try {
        return await queryClient.fetchQuery({
          queryKey: ['maktabah-page', book.slug, volumeNum, pageNum],
          staleTime: Infinity,
          queryFn: async () => {
            const qs = new URLSearchParams({
              slug: book.slug,
              p: String(pageNum),
              v: String(volumeNum),
            });
            const res = await fetch(`/api/maktabah/page?${qs.toString()}`);
            if (!res.ok) return null;
            const json = (await res.json()) as { page?: ReaderPageData };
            return json.page ?? null;
          },
        });
      } catch {
        return null;
      }
    };

    let cancelled = false;

    if (missingPriority.length > 0) {
      for (const p of missingPriority) fetchedRef.current.add(p);
      const raf = window.requestAnimationFrame(() => {
        if (!cancelled) {
          setLoadingPageNums((prev) => Array.from(new Set([...prev, ...missingPriority])));
        }
      });

      void Promise.all(missingPriority.map((p) => fetchViaQuery(p))).then((loaded) => {
        if (cancelled) return;
        const valid = loaded.filter((x): x is ReaderPageData => x !== null);
        if (valid.length > 0) {
          setLivePages((prev) => {
            const next = new Map(prev);
            for (const item of valid) next.set(item.pageNumber, item);
            return next;
          });
        }
        setLoadingPageNums((prev) => prev.filter((n) => !missingPriority.includes(n)));
      });

      return () => {
        cancelled = true;
        window.cancelAnimationFrame(raf);
      };
    }

    // Silent background look-ahead (zero loading spinners shown to user!)
    if (missingBg.length > 0) {
      for (const p of missingBg) fetchedRef.current.add(p);
      void Promise.all(missingBg.map((p) => fetchViaQuery(p))).then((loaded) => {
        if (cancelled) return;
        const valid = loaded.filter((x): x is ReaderPageData => x !== null);
        if (valid.length > 0) {
          setLivePages((prev) => {
            const next = new Map(prev);
            for (const item of valid) next.set(item.pageNumber, item);
            return next;
          });
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [book.slug, cursor, currentContentPageNum, maxPage, payload.page?.volumeNumber, payload.source, queryClient, viewMode]);

  // Silent background prefetch for next pages in DB mode.
  useEffect(() => {
    if (payload.source !== 'database' || cursor < 2) return;
    const qs = new URLSearchParams({
      slug: book.slug,
      page: String(currentContentPageNum),
      volume: String(payload.page?.volumeNumber ?? 1),
    });
    void fetch(`/api/maktabah/prefetch?${qs.toString()}`).catch(() => undefined);
  }, [book.slug, cursor, currentContentPageNum, payload.page?.volumeNumber, payload.source]);

  useEffect(() => {
    return () => {
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
      if (zoomHudTimerRef.current !== null) {
        window.clearTimeout(zoomHudTimerRef.current);
      }
    };
  }, []);

  const navigateToCursor = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(maxCursor, next));
      if (clamped === cursor && !turnAnim) return;
      setAiNotice(null);

      if (viewMode === 'scroll') {
        setTurnAnim(null);
        setCursor(clamped);
        const targetId =
          clamped === 0
            ? 'kitab-slot-cover'
            : clamped === 1
              ? 'kitab-slot-info'
              : `kitab-page-${clamped - 1}`;
        document.getElementById(targetId)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
        return;
      }

      // Cancel any in-flight animation cleanly if user flips rapidly.
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
        turnTimerRef.current = null;
      }

      const isCoverOpen = cursor === 0 && clamped === 1;
      const isBookSpreadFlip =
        viewMode === '2up' && cursor >= 2 && clamped >= 2 && Math.abs(clamped - cursor) <= 2;

      if (isCoverOpen || isBookSpreadFlip) {
        const dir: PageTurnAnimation['dir'] = isCoverOpen
          ? 'cover-open'
          : clamped > cursor
            ? 'next'
            : 'prev';
        const durationMs = isCoverOpen ? 760 : 680;
        turnIdRef.current += 1;
        setTurnAnim({ id: turnIdRef.current, dir, fromCursor: cursor, toCursor: clamped });
        turnTimerRef.current = window.setTimeout(() => {
          setCursor(clamped);
          setTurnAnim(null);
          turnTimerRef.current = null;
        }, durationMs);
        return;
      }

      // Single-page (1-Up) or distant scrubber jump: turn cleanly or snap.
      if (viewMode === '1up' && cursor >= 2 && clamped >= 2 && Math.abs(clamped - cursor) === 1) {
        const dir: PageTurnAnimation['dir'] = clamped > cursor ? 'next' : 'prev';
        turnIdRef.current += 1;
        setTurnAnim({ id: turnIdRef.current, dir, fromCursor: cursor, toCursor: clamped });
        turnTimerRef.current = window.setTimeout(() => {
          setCursor(clamped);
          setTurnAnim(null);
          turnTimerRef.current = null;
        }, 680);
        return;
      }

      setTurnAnim(null);
      setCursor(clamped);
    },
    [cursor, maxCursor, turnAnim, viewMode],
  );

  const stepCursor = useCallback(
    (delta: number) => {
      if (delta > 0) {
        if (cursor === 0) {
          navigateToCursor(1);
          return;
        }
        if (cursor === 1) {
          navigateToCursor(2);
          return;
        }
        const step = viewMode === '2up' ? 2 : 1;
        navigateToCursor(cursor + step);
      } else {
        if (cursor <= 1) {
          navigateToCursor(0);
          return;
        }
        if (cursor === 2) {
          navigateToCursor(1);
          return;
        }
        const step = viewMode === '2up' ? 2 : 1;
        navigateToCursor(Math.max(2, cursor - step));
      }
    },
    [cursor, navigateToCursor, viewMode],
  );

  // Keyboard navigation matching authentic Arabic RTL book direction:
  // ArrowLeft = forward (next page/spread), ArrowRight = back (toward cover).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent): void {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setFihrisOpen(false);
        setTranslateOpen(false);
      } else if (e.key === 'ArrowLeft') {
        stepCursor(1);
      } else if (e.key === 'ArrowRight') {
        stepCursor(-1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepCursor]);

  // Compute RTL 2-Up spread helper: Right = odd page (1, 3, 5), Left = even page (2, 4, 6).
  const spreadForCursor = (slot: number): { right: number | null; left: number | null } => {
    if (slot < 2) return { right: null, left: null };
    const pNum = slot - 1;
    const r = pNum % 2 === 1 ? pNum : pNum - 1;
    return { right: r, left: r + 1 };
  };

  const rightPageNum =
    cursor >= 2
      ? viewMode === '2up'
        ? spreadForCursor(cursor).right
        : currentContentPageNum
      : null;
  const leftPageNum =
    cursor >= 2 && viewMode === '2up' && rightPageNum !== null ? rightPageNum + 1 : null;

  const rightPage = rightPageNum ? (pageMap.get(rightPageNum) ?? null) : null;
  const activePage = rightPage ?? payload.page;

  const canGoPrev = cursor > 0;
  const canGoNext =
    cursor === 0 ||
    cursor === 1 ||
    (viewMode === '2up' && leftPageNum !== null ? leftPageNum < maxPage : currentContentPageNum < maxPage);

  // Active 3D turning leaf page pairs (for realistic front/back hinged flip!)
  const fromSpread = turnAnim ? spreadForCursor(turnAnim.fromCursor) : null;
  const toSpread = turnAnim ? spreadForCursor(turnAnim.toCursor) : null;

  const statusLabel =
    cursor === 0
      ? 'Sampul Depan'
      : cursor === 1
        ? 'Info Kitab'
        : viewMode === '2up' && leftPageNum && leftPageNum <= maxPage
          ? `Hlm ${rightPageNum}–${leftPageNum} / ${maxPage}`
          : `Hlm ${currentContentPageNum} / ${maxPage}`;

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

  function handleCopyCleanPageText(targetPage: ReaderPageData): void {
    const cleanText = buildCleanPageCopyText({
      matanAr: targetPage.matanAr,
      syarahAr: aiHarakat[targetPage.id] ?? targetPage.bodyDiacritizedAr ?? targetPage.syarahAr,
      footnotesAr: targetPage.footnotesAr,
      citationText: targetPage.citationText,
      showHarakat,
      tocEntriesForPage: tocByPage.get(targetPage.pageNumber) ?? [],
    });
    void navigator.clipboard.writeText(cleanText);
    setCopiedTextKey(targetPage.id);
    setTimeout(() => {
      setCopiedTextKey((prev) => (prev === targetPage.id ? null : prev));
    }, 1800);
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

  const fihrisListContent = (
    <FihrisTreePanel
      toc={toc}
      cursor={cursor}
      currentContentPageNum={currentContentPageNum}
      palette={palette}
      onJumpCover={() => navigateToCursor(0)}
      onJumpInfo={() => navigateToCursor(1)}
      onJumpPage={(pageNumber) => {
        navigateToCursor(pageNumber + 1);
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setFihrisOpen(false);
        }
      }}
      onClose={() => setFihrisOpen(false)}
    />
  );

  return (
    <div className={`fixed inset-0 flex flex-col overflow-hidden transition-colors duration-300 ${palette.desk}`}>
      {/* Slim Top Chrome (48px) */}
      <header className={`z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b px-3 sm:px-4 ${palette.bar} ${palette.barBorder}`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/kitab"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/15 transition hover:bg-white/10 active:scale-95"
            aria-label="Kembali ke katalog kitab"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <span
              lang={isArabicDominant(book.titleAr) ? 'ar' : undefined}
              dir={isArabicDominant(book.titleAr) ? 'rtl' : undefined}
              className={`truncate font-semibold ${
                hasDistinctLatinTitle(book.titleAr, book.titleLatin)
                  ? 'font-serif text-sm'
                  : 'font-arab text-[16px] leading-none'
              }`}
            >
              {hasDistinctLatinTitle(book.titleAr, book.titleLatin) ? book.titleLatin : book.titleAr}
            </span>
            {hasDistinctLatinTitle(book.titleAr, book.titleLatin) ? (
              <span
                lang="ar"
                dir="rtl"
                className={`font-arab hidden truncate text-sm lg:inline ${palette.barMuted}`}
              >
                {book.titleAr}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setShowHarakat((v) => !v)}
            className={`h-8 rounded-md border px-2.5 font-semibold transition active:scale-95 ${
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
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-semibold transition active:scale-95 ${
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
            onClick={() => setFihrisOpen((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-semibold transition active:scale-95 ${
              fihrisOpen
                ? 'border-gold-400 bg-gold-500 text-emerald-950'
                : 'border-white/15 hover:bg-white/10'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fihris</span>
          </button>

          {activePage && cursor >= 2 ? (
            <button
              type="button"
              onClick={() => handleCopyCleanPageText(activePage)}
              title="Salin teks halaman bersih beserta sitasi"
              className="hidden h-8 items-center gap-1 rounded-md border border-white/15 px-2.5 transition hover:bg-white/10 active:scale-95 lg:inline-flex"
            >
              {copiedTextKey === activePage.id ? (
                <Check className="h-3.5 w-3.5 text-gold-300" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="text-[11px]">
                {copiedTextKey === activePage.id ? 'Tersalin' : 'Salin Teks'}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleCopyCitation}
            title="Salin sitasi akademis"
            className="hidden h-8 items-center gap-1 rounded-md border border-white/15 px-2.5 transition hover:bg-white/10 active:scale-95 md:inline-flex"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="text-[11px]">{copied ? 'Tersalin' : 'Sitasi'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Layar Penuh"
            aria-label="Layar Penuh"
            className="hidden h-8 w-8 items-center justify-center rounded-md border border-white/15 transition hover:bg-white/10 active:scale-95 md:inline-flex"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Split Workspace: [Book Desk (flex-1)] + [Docked Fihris Panel on RIGHT (Desktop)] */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Book Desk (Pinch-to-Zoom 2 jari + Double-Tap + Ctrl/Cmd Wheel Zoom!) */}
        <main
          onTouchStart={handleTouchStartZoom}
          onTouchMove={handleTouchMoveZoom}
          onTouchEnd={handleTouchEndZoom}
          onTouchCancel={handleTouchEndZoom}
          onWheel={handleWheelZoom}
          className={`kitab-perspective relative flex min-h-0 min-w-0 flex-1 items-center justify-center p-3 sm:p-4 ${
            canvasZoom > 1.01 ? 'overflow-auto' : 'overflow-hidden'
          }`}
        >
          {/* Floating Zoom Indicator HUD */}
          {zoomHudVisible ? (
            <div className="pointer-events-none fixed top-16 left-1/2 z-40 -translate-x-1/2 rounded-full bg-black/75 px-3.5 py-1 text-xs font-semibold text-white shadow-lg backdrop-blur-xs">
              Kanvas {Math.round(canvasZoom * 100)}%
            </div>
          ) : null}

          {/* Lively Side Flip Buttons (RTL: Left = Next, Right = Prev) */}
          {viewMode !== 'scroll' ? (
            <>
              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => stepCursor(1)}
                aria-label="Halaman berikutnya (ke kiri)"
                title="Halaman berikutnya (←)"
                className="group absolute top-1/2 left-2.5 z-20 hidden h-12 w-10 -translate-y-1/2 items-center justify-center rounded-md bg-black/35 text-white backdrop-blur-xs transition hover:bg-black/65 active:scale-90 disabled:opacity-15 lg:flex"
              >
                <ChevronLeft className="h-6 w-6 transition-transform group-hover:-translate-x-0.5" />
              </button>
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={() => stepCursor(-1)}
                aria-label="Halaman sebelumnya (ke kanan)"
                title="Halaman sebelumnya (→)"
                className="group absolute top-1/2 right-2.5 z-20 hidden h-12 w-10 -translate-y-1/2 items-center justify-center rounded-md bg-black/35 text-white backdrop-blur-xs transition hover:bg-black/65 active:scale-90 disabled:opacity-15 lg:flex"
              >
                <ChevronRight className="h-6 w-6 transition-transform group-hover:translate-x-0.5" />
              </button>
            </>
          ) : null}

          {/* MODE: 2-UP & 1-UP (True Physical 3D Hinged Leaf Flip + Scalable Canvas Zoom) */}
          {viewMode !== 'scroll' ? (
            <div
              style={{
                transform: `scale(${canvasZoom})`,
                transformOrigin: canvasZoom > 1.01 ? 'top center' : 'center center',
              }}
              className="kitab-perspective flex h-full w-full items-center justify-center transition-transform duration-150 ease-out"
            >
              {/* SLOT 0: CLOSED HARDCOVER FRONT COVER (with realistic swing-open 3D hinge!) */}
              {cursor === 0 ? (
                <div className="flex h-full max-h-[calc(100dvh-132px)] flex-col items-center justify-center gap-3">
                  <div className="kitab-perspective relative w-[min(390px,82vw,calc((100dvh-190px)*0.722))]">
                    {/* Inner Info Page revealed beneath as hardcover swings open */}
                    {turnAnim?.dir === 'cover-open' ? (
                      <div className="absolute inset-0 overflow-hidden rounded-[2px] shadow-lg">
                        <BookInfoSheet
                          book={book}
                          toc={toc}
                          palette={palette}
                          onStartReading={() => navigateToCursor(2)}
                          onJumpPage={(pageNumber) => navigateToCursor(pageNumber + 1)}
                          fitViewport
                        />
                      </div>
                    ) : null}

                    {/* Hardcover hinged on its right spine */}
                    <button
                      key={turnAnim?.id ?? 'cover-static'}
                      type="button"
                      onClick={() => navigateToCursor(1)}
                      className={`group relative block w-full cursor-pointer transition duration-300 hover:scale-[1.015] active:scale-[0.985] ${
                        turnAnim?.dir === 'cover-open'
                          ? 'kitab-leaf-3d animate-cover-swing-open pointer-events-none'
                          : ''
                      }`}
                      aria-label="Buka sampul kitab"
                    >
                      <BookCover
                        titleAr={book.titleAr}
                        titleLatin={book.titleLatin}
                        authorNameAr={book.authorNameAr}
                        authorNameLatin={book.authorNameLatin}
                        categoryLabel={book.categoryNameId}
                        theme={book.coverTheme}
                      />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateToCursor(1)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-emerald-900 px-5 text-xs font-semibold text-parchment-50 shadow-md transition hover:bg-emerald-800 active:scale-95"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Buka Kitab (←)
                  </button>
                </div>
              ) : null}

              {/* SLOT 1: BOOK IDENTITY & BIBLIOGRAPHIC INFO PAGE */}
              {cursor === 1 ? (
                <div className="h-full max-h-[calc(100dvh-132px)] w-full max-w-[650px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.42),0_0_0_1px_rgba(0,0,0,0.08)]">
                  <BookInfoSheet
                    book={book}
                    toc={toc}
                    palette={palette}
                    onStartReading={() => navigateToCursor(2)}
                    onJumpPage={(pageNumber) => navigateToCursor(pageNumber + 1)}
                    fitViewport
                  />
                </div>
              ) : null}

              {/* SLOT 2+: 2-UP RTL OPEN BOOK SPREAD WITH TRUE 2-SIDED 3D TURNING LEAF */}
              {cursor >= 2 && viewMode === '2up' ? (
                <div className="kitab-perspective relative grid h-full max-h-[calc(100dvh-132px)] w-full max-w-[1140px] grid-cols-1 rounded-[3px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.44),0_0_0_1px_rgba(0,0,0,0.08)] lg:grid-cols-2">
                  {/* Stacked physical paper edges */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-1.5 inset-y-1 hidden w-1.5 rounded-r-[2px] bg-[repeating-linear-gradient(90deg,#e9e5db_0px,#cfc8bc_1px,#f4f1ea_2px)] shadow-sm lg:block"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-1.5 inset-y-1 hidden w-1.5 rounded-l-[2px] bg-[repeating-linear-gradient(90deg,#e9e5db_0px,#cfc8bc_1px,#f4f1ea_2px)] shadow-sm lg:block"
                  />

                  {/* STATIC BASE LEFT: during forward turn show TARGET left (revealed underneath); otherwise current left */}
                  {(() => {
                    const baseLeftNum =
                      turnAnim?.dir === 'next' && toSpread?.left
                        ? toSpread.left
                        : leftPageNum;
                    const baseLeftPage = baseLeftNum ? (pageMap.get(baseLeftNum) ?? null) : null;
                    return (
                      <div className="order-2 min-h-0 lg:order-1">
                        {baseLeftPage ? (
                          <PrintedKitabSheet
                            bookTitleAr={book.titleAr}
                            authorNameAr={book.authorNameAr}
                            pageData={baseLeftPage}
                            side="left"
                            palette={palette}
                            theme={theme}
                            tocForPage={tocByPage.get(baseLeftPage.pageNumber)}
                            showHarakat={showHarakat}
                            diacritizedOverride={aiHarakat[baseLeftPage.id]}
                            fontSize={fontSize}
                            fitViewport
                            isPageCopied={copiedTextKey === baseLeftPage.id}
                            onCopyPageText={handleCopyCleanPageText}
                          />
                        ) : (
                          <div
                            className={`flex h-full flex-col items-center justify-center rounded-l-[2px] p-8 text-center ${palette.paper} ${palette.paperMuted}`}
                          >
                            <BookOpen className="mb-3 h-10 w-10 opacity-25" />
                            <p className="font-arab text-lg" lang="ar" dir="rtl">
                              {baseLeftNum && loadingPageNums.includes(baseLeftNum)
                                ? 'جاري تحميل الصفحة…'
                                : 'نهاية الجزء المتاح'}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* STATIC BASE RIGHT: during backward turn show TARGET right (revealed underneath); otherwise current right */}
                  {(() => {
                    const baseRightNum =
                      turnAnim?.dir === 'prev' && toSpread?.right
                        ? toSpread.right
                        : rightPageNum;
                    const baseRightPage = baseRightNum ? (pageMap.get(baseRightNum) ?? null) : null;
                    return (
                      <div className="order-1 min-h-0 lg:order-2">
                        {baseRightPage ? (
                          <PrintedKitabSheet
                            bookTitleAr={book.titleAr}
                            authorNameAr={book.authorNameAr}
                            pageData={baseRightPage}
                            side="right"
                            palette={palette}
                            theme={theme}
                            tocForPage={tocByPage.get(baseRightPage.pageNumber)}
                            showHarakat={showHarakat}
                            diacritizedOverride={aiHarakat[baseRightPage.id]}
                            fontSize={fontSize}
                            fitViewport
                            isPageCopied={copiedTextKey === baseRightPage.id}
                            onCopyPageText={handleCopyCleanPageText}
                          />
                        ) : (
                          <div
                            className={`flex h-full flex-col items-center justify-center rounded-r-[2px] p-8 text-center ${palette.paper} ${palette.paperMuted}`}
                          >
                            <BookOpen className="mb-3 h-10 w-10 animate-pulse opacity-35" />
                            <p className="font-arab text-lg" lang="ar" dir="rtl">
                              {baseRightNum && loadingPageNums.includes(baseRightNum)
                                ? 'جاري تحميل الصفحة…'
                                : 'لم تتوفر هذه الصفحة بعد'}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* DYNAMIC 3D TURNING LEAF OVERLAY (hinged straight at the center spine!) */}
                  {turnAnim && turnAnim.dir === 'next' && fromSpread && toSpread ? (
                    <div
                      key={turnAnim.id}
                      className="kitab-leaf-3d animate-leaf-turn-next pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-1/2 lg:block"
                    >
                      {/* Front face = page leaving on LEFT */}
                      <div className="kitab-leaf-face absolute inset-0 overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
                        {fromSpread.left && pageMap.get(fromSpread.left) ? (
                          <PrintedKitabSheet
                            bookTitleAr={book.titleAr}
                            authorNameAr={book.authorNameAr}
                            pageData={pageMap.get(fromSpread.left)!}
                            side="left"
                            palette={palette}
                            theme={theme}
                            tocForPage={tocByPage.get(fromSpread.left)}
                            showHarakat={showHarakat}
                            diacritizedOverride={aiHarakat[pageMap.get(fromSpread.left)!.id]}
                            fontSize={fontSize}
                            fitViewport
                          />
                        ) : (
                          <div className={`h-full w-full ${palette.paper}`} />
                        )}
                        <div className="animate-turn-shade pointer-events-none absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/15" />
                      </div>

                      {/* Back face = new odd page landing on RIGHT */}
                      <div className="kitab-leaf-face kitab-leaf-back absolute inset-0 overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
                        {toSpread.right && pageMap.get(toSpread.right) ? (
                          <PrintedKitabSheet
                            bookTitleAr={book.titleAr}
                            authorNameAr={book.authorNameAr}
                            pageData={pageMap.get(toSpread.right)!}
                            side="right"
                            palette={palette}
                            theme={theme}
                            tocForPage={tocByPage.get(toSpread.right)}
                            showHarakat={showHarakat}
                            diacritizedOverride={aiHarakat[pageMap.get(toSpread.right)!.id]}
                            fontSize={fontSize}
                            fitViewport
                          />
                        ) : (
                          <div className={`h-full w-full ${palette.paper}`} />
                        )}
                        <div className="animate-turn-shade pointer-events-none absolute inset-0 bg-gradient-to-l from-black/20 via-transparent to-black/20" />
                      </div>
                    </div>
                  ) : null}

                  {turnAnim && turnAnim.dir === 'prev' && fromSpread && toSpread ? (
                    <div
                      key={turnAnim.id}
                      className="kitab-leaf-3d animate-leaf-turn-prev pointer-events-none absolute inset-y-0 right-0 z-20 hidden w-1/2 lg:block"
                    >
                      {/* Front face = page leaving on RIGHT */}
                      <div className="kitab-leaf-face absolute inset-0 overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
                        {fromSpread.right && pageMap.get(fromSpread.right) ? (
                          <PrintedKitabSheet
                            bookTitleAr={book.titleAr}
                            authorNameAr={book.authorNameAr}
                            pageData={pageMap.get(fromSpread.right)!}
                            side="right"
                            palette={palette}
                            theme={theme}
                            tocForPage={tocByPage.get(fromSpread.right)}
                            showHarakat={showHarakat}
                            diacritizedOverride={aiHarakat[pageMap.get(fromSpread.right)!.id]}
                            fontSize={fontSize}
                            fitViewport
                          />
                        ) : (
                          <div className={`h-full w-full ${palette.paper}`} />
                        )}
                        <div className="animate-turn-shade pointer-events-none absolute inset-0 bg-gradient-to-l from-black/25 via-transparent to-black/15" />
                      </div>

                      {/* Back face = previous even page landing on LEFT */}
                      <div className="kitab-leaf-face kitab-leaf-back absolute inset-0 overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
                        {toSpread.left && pageMap.get(toSpread.left) ? (
                          <PrintedKitabSheet
                            bookTitleAr={book.titleAr}
                            authorNameAr={book.authorNameAr}
                            pageData={pageMap.get(toSpread.left)!}
                            side="left"
                            palette={palette}
                            theme={theme}
                            tocForPage={tocByPage.get(toSpread.left)}
                            showHarakat={showHarakat}
                            diacritizedOverride={aiHarakat[pageMap.get(toSpread.left)!.id]}
                            fontSize={fontSize}
                            fitViewport
                          />
                        ) : (
                          <div className={`h-full w-full ${palette.paper}`} />
                        )}
                        <div className="animate-turn-shade pointer-events-none absolute inset-0 bg-gradient-to-r from-black/20 via-transparent to-black/20" />
                      </div>
                    </div>
                  ) : null}

                  {/* Center Spine Ambient Shadow during page turn */}
                  {turnAnim ? (
                    <div
                      aria-hidden="true"
                      className="animate-turn-shade pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden w-16 -translate-x-1/2 bg-gradient-to-r from-transparent via-black/30 to-transparent lg:block"
                    />
                  ) : null}
                </div>
              ) : null}

              {/* SLOT 2+: 1-UP SINGLE BOOK PAGE (with realistic spine-hinged turn!) */}
              {cursor >= 2 && viewMode === '1up' ? (
                <div className="kitab-perspective relative h-full max-h-[calc(100dvh-132px)] w-full max-w-[620px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.44),0_0_0_1px_rgba(0,0,0,0.08)]">
                  {/* Target/current underlying page */}
                  {(() => {
                    const targetPage =
                      turnAnim && pageMap.get(turnAnim.toCursor - 1)
                        ? pageMap.get(turnAnim.toCursor - 1)!
                        : activePage;
                    return targetPage ? (
                      <PrintedKitabSheet
                        bookTitleAr={book.titleAr}
                        authorNameAr={book.authorNameAr}
                        pageData={targetPage}
                        side="single"
                        palette={palette}
                        theme={theme}
                        tocForPage={tocByPage.get(targetPage.pageNumber)}
                        showHarakat={showHarakat}
                        diacritizedOverride={aiHarakat[targetPage.id]}
                        fontSize={fontSize}
                        fitViewport
                        isPageCopied={copiedTextKey === targetPage.id}
                        onCopyPageText={handleCopyCleanPageText}
                      />
                    ) : null;
                  })()}

                  {/* Turning single leaf peeling off */}
                  {turnAnim &&
                  turnAnim.dir !== 'cover-open' &&
                  pageMap.get(turnAnim.fromCursor - 1) ? (
                    <div
                      key={turnAnim.id}
                      className={`kitab-leaf-3d pointer-events-none absolute inset-0 z-20 ${
                        turnAnim.dir === 'next'
                          ? 'animate-leaf-turn-next'
                          : 'animate-leaf-turn-prev'
                      }`}
                    >
                      <div className="kitab-leaf-face absolute inset-0 overflow-hidden shadow-2xl">
                        <PrintedKitabSheet
                          bookTitleAr={book.titleAr}
                          authorNameAr={book.authorNameAr}
                          pageData={pageMap.get(turnAnim.fromCursor - 1)!}
                          side="single"
                          palette={palette}
                          theme={theme}
                          tocForPage={tocByPage.get(turnAnim.fromCursor - 1)}
                          showHarakat={showHarakat}
                          diacritizedOverride={aiHarakat[pageMap.get(turnAnim.fromCursor - 1)!.id]}
                          fontSize={fontSize}
                          fitViewport
                        />
                        <div className="animate-turn-shade pointer-events-none absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/20" />
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            /* MODE: VERTICAL DOWNWARD CONTINUOUS SCROLL (Responsive Phone/Tablet/Desktop) */
            <div
              ref={scrollStripRef}
              className="flex h-full w-full flex-col items-center gap-6 overflow-x-hidden overflow-y-auto px-3 py-5 sm:px-6"
            >
              {/* Cover */}
              <div
                id="kitab-slot-cover"
                className="flex w-full max-w-[400px] shrink-0 items-center justify-center"
              >
                <div className="w-full">
                  <BookCover
                    titleAr={book.titleAr}
                    titleLatin={book.titleLatin}
                    authorNameAr={book.authorNameAr}
                    authorNameLatin={book.authorNameLatin}
                    categoryLabel={book.categoryNameId}
                    theme={book.coverTheme}
                  />
                </div>
              </div>

              {/* Info Kitab */}
              <div
                id="kitab-slot-info"
                className="w-full max-w-[680px] shrink-0 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.34)]"
              >
                <BookInfoSheet
                  book={book}
                  toc={toc}
                  palette={palette}
                  onStartReading={() => navigateToCursor(2)}
                  onJumpPage={(pageNumber) => navigateToCursor(pageNumber + 1)}
                  fitViewport={false}
                />
              </div>

              {/* Content pages stacked vertically top -> bottom */}
              {sortedPages.map((pg) => (
                <div
                  key={pg.id}
                  id={`kitab-page-${pg.pageNumber}`}
                  className="w-full max-w-[680px] shrink-0 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.34)]"
                >
                  <PrintedKitabSheet
                    bookTitleAr={book.titleAr}
                    authorNameAr={book.authorNameAr}
                    pageData={pg}
                    side="single"
                    palette={palette}
                    theme={theme}
                    tocForPage={tocByPage.get(pg.pageNumber)}
                    showHarakat={showHarakat}
                    diacritizedOverride={aiHarakat[pg.id]}
                    fontSize={fontSize}
                    fitViewport={false}
                    isPageCopied={copiedTextKey === pg.id}
                    onCopyPageText={handleCopyCleanPageText}
                  />
                </div>
              ))}
            </div>
          )}
        </main>

        {/* DOCKED FIHRIS SIDEBAR ON THE RIGHT (Desktop lg+) — Never floats over kitab! */}
        {fihrisOpen ? (
          <aside
            aria-label="Fihris Kitab"
            className={`hidden h-full w-[290px] shrink-0 flex-col border-l transition-all duration-300 lg:flex xl:w-[320px] ${palette.dockBg} ${palette.dockBorder} ${palette.paperText}`}
          >
            {fihrisListContent}
          </aside>
        ) : null}
      </div>

      {/* Bottom Archive.org-Style Scrubber & View Mode Bar (52px, TRUE RTL Right -> Left!) */}
      <footer
        className={`z-30 flex h-[52px] shrink-0 items-center justify-between gap-2 border-t px-3 text-xs sm:gap-3 sm:px-4 ${palette.bar} ${palette.barBorder}`}
      >
        <div className="shrink-0 font-mono text-[11px] font-semibold text-white">
          {statusLabel}
        </div>

        {/* RTL Scrubber: Right (0 = Sampul) -> Left (maxCursor = Halaman Akhir) */}
        <div className="flex min-w-[110px] flex-1 items-center gap-2 sm:max-w-[440px]">
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => stepCursor(1)}
            aria-label="Lanjut ke kiri (halaman berikutnya)"
            title="Berikutnya (←)"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 transition hover:bg-white/10 active:scale-90 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <input
            type="range"
            dir="rtl"
            min={0}
            max={maxCursor}
            value={cursor}
            onChange={(e) => navigateToCursor(Number(e.target.value))}
            aria-label="Geser halaman kitab dari kanan ke kiri"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/25 accent-[#d4b062]"
          />

          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => stepCursor(-1)}
            aria-label="Kembali ke kanan (halaman sebelumnya)"
            title="Sebelumnya (→)"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 transition hover:bg-white/10 active:scale-90 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* 1 Hal / 2 Hal / Scroll */}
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
                  onClick={() => {
                    userPickedModeRef.current = true;
                    setViewMode(m.id);
                  }}
                  title={m.label}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10.5px] font-semibold transition active:scale-95 ${
                    viewMode === m.id ? 'bg-gold-500 text-emerald-950' : 'hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden md:inline">{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Canvas Zoom Control (70% - 220%, reset 100%) */}
          <div className="hidden items-center rounded-md border border-white/15 px-1 sm:flex">
            <button
              type="button"
              onClick={() => updateCanvasZoom((z) => z - 0.1)}
              className="inline-flex h-7 w-6 items-center justify-center transition hover:text-gold-300 active:scale-90"
              aria-label="Perkecil kanvas kitab"
              title="Perkecil kanvas"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => updateCanvasZoom(1)}
              title="Reset ukuran kanvas ke 100%"
              className="min-w-[38px] px-1 text-[10px] font-semibold transition hover:text-gold-300"
            >
              {Math.round(canvasZoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => updateCanvasZoom((z) => z + 0.1)}
              className="inline-flex h-7 w-6 items-center justify-center transition hover:text-gold-300 active:scale-90"
              aria-label="Perbesar kanvas kitab"
              title="Perbesar kanvas"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          {/* Font Size Zoom */}
          <div className="hidden items-center rounded-md border border-white/15 px-1 md:flex">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(13, s - 1))}
              className="inline-flex h-7 w-6 items-center justify-center transition hover:text-gold-300 active:scale-90"
              aria-label="Perkecil huruf"
              title="Perkecil huruf"
            >
              <span className="text-[10px] font-bold">A-</span>
            </button>
            <span className="px-1 text-[10px] font-semibold">{fontSize}</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(28, s + 1))}
              className="inline-flex h-7 w-6 items-center justify-center transition hover:text-gold-300 active:scale-90"
              aria-label="Perbesar huruf"
              title="Perbesar huruf"
            >
              <span className="text-[10px] font-bold">A+</span>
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
                className={`h-4 w-4 rounded-full border border-white/30 transition active:scale-90 ${t.cls} ${
                  theme === t.id ? 'ring-2 ring-gold-400 ring-offset-1 ring-offset-[#222]' : ''
                }`}
              />
            ))}
          </div>
        </div>
      </footer>

      {/* Mobile-only Fihris Slide-over (Desktop uses docked panel above!) */}
      {fihrisOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs lg:hidden"
          onClick={() => setFihrisOpen(false)}
        >
          <aside
            className={`absolute inset-y-0 right-0 flex w-[min(320px,86vw)] flex-col border-l shadow-2xl ${palette.dockBg} ${palette.dockBorder} ${palette.paperText}`}
            onClick={(e) => e.stopPropagation()}
          >
            {fihrisListContent}
          </aside>
        </div>
      ) : null}

      {/* Translation Drawer (Left Desktop / Bottom Sheet Mobile) */}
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
