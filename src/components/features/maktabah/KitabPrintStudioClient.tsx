'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, FileDown, Loader2, Printer } from 'lucide-react';
import { normalizeArabicSearch, stripArabicDiacritics } from '@/lib/arabic';
import type { EditionCode } from '@/lib/maktabah/editions';
import { parseBookInfoAr } from '@/lib/maktabah/info-parser';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import type { BookReaderPayload, ReaderPageData, ReaderTocItem } from '@/lib/maktabah/reader-service';

interface KitabPrintStudioClientProps {
  payload: BookReaderPayload;
  editionCode: EditionCode;
  volumeNumber: number;
}

export function KitabPrintStudioClient({
  payload,
  editionCode,
  volumeNumber,
}: KitabPrintStudioClientProps) {
  const { book, toc } = payload;
  const maxAvailable = Math.max(1, book.totalPages);

  const [fromPage, setFromPage] = useState(1);
  const [toPage, setToPage] = useState(Math.min(maxAvailable, 25));
  const [includeHarakat, setIncludeHarakat] = useState(true);
  const [pages, setPages] = useState<ReaderPageData[]>(() =>
    [...payload.allPages].sort((a, b) => a.pageNumber - b.pageNumber),
  );
  const [progress, setProgress] = useState<{ done: number; total: number; status: string } | null>(
    null,
  );
  const [readyToPrint, setReadyToPrint] = useState(false);

  const uniqueToc = useMemo(() => {
    const seen = new Set<string>();
    const out: ReaderTocItem[] = [];
    for (const item of toc) {
      const k = `${normalizeArabicSearch(item.titleAr)}:${item.pageNumber}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(item);
      if (out.length >= 120) break;
    }
    return out;
  }, [toc]);

  const parsedInfo = useMemo(() => parseBookInfoAr(book.bookInfoAr), [book.bookInfoAr]);

  const selectedPages = useMemo(
    () =>
      pages
        .filter((p) => p.pageNumber >= fromPage && p.pageNumber <= toPage)
        .sort((a, b) => a.pageNumber - b.pageNumber),
    [pages, fromPage, toPage],
  );

  async function prepareAndPrint() {
    const safeStart = Math.max(1, Math.min(fromPage, maxAvailable));
    const safeEnd = Math.max(safeStart, Math.min(toPage, safeStart + 99, maxAvailable));
    const total = safeEnd - safeStart + 1;

    setReadyToPrint(false);
    setProgress({ done: 0, total, status: 'Menyiapkan sampul & daftar isi…' });

    const existingMap = new Map<number, ReaderPageData>();
    for (const p of pages) existingMap.set(p.pageNumber, p);

    let done = 0;
    for (let num = safeStart; num <= safeEnd; num += 1) {
      if (!existingMap.has(num)) {
        try {
          const qs = new URLSearchParams({
            slug: book.slug,
            p: String(num),
            v: String(volumeNumber),
            ed: editionCode,
          });
          const res = await fetch(`/api/maktabah/page?${qs.toString()}`);
          if (res.ok) {
            const json = (await res.json()) as { page?: ReaderPageData };
            if (json.page) existingMap.set(json.page.pageNumber, json.page);
          }
        } catch {
          // Keep going gracefully for remaining pages.
        }
      }
      done += 1;
      setProgress({
        done,
        total,
        status: `Menyusun halaman ${num} (${done}/${total})…`,
      });
    }

    const merged = Array.from(existingMap.values()).sort((a, b) => a.pageNumber - b.pageNumber);
    setPages(merged);
    setFromPage(safeStart);
    setToPage(safeEnd);
    setProgress({ done: total, total, status: 'Selesai! Siap dicetak / disimpan ke PDF.' });
    setReadyToPrint(true);

    window.setTimeout(() => {
      window.print();
    }, 350);
  }

  const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#f2eee5] text-[#1f1a14]">
      <style>{`
        @media print {
          @page {
            size: 176mm 250mm;
            margin: 18mm 16mm 18mm 16mm;
          }
          body {
            background: #ffffff !important;
            color: #16130f !important;
          }
          .print-hide {
            display: none !important;
          }
          .print-sheet {
            box-shadow: none !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            max-width: none !important;
            width: 100% !important;
            min-height: auto !important;
            break-after: page;
            page-break-after: always;
          }
          .print-avoid-break {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      {/* Interactive Control Toolbar (hidden automatically when printing/saving PDF) */}
      <div className="print-hide sticky top-0 z-40 border-b border-black/10 bg-[#0d3328] px-4 py-3 text-white shadow-md">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={`/kitab/${book.slug}?v=${volumeNumber}&ed=${editionCode}`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 hover:bg-white/10"
              aria-label="Kembali ke pembaca kitab"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-gold-300 uppercase">
                Edisi Cetak B5 · Nahdlatut Turats
              </p>
              <p lang="ar" dir="rtl" className="font-arab truncate text-sm font-bold">
                {book.titleAr}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1">
              <span>Hal:</span>
              <input
                type="number"
                min={1}
                max={maxAvailable}
                value={fromPage}
                onChange={(e) => setFromPage(Math.max(1, Number(e.target.value) || 1))}
                className="w-12 rounded bg-white/15 px-1 text-center font-mono outline-none"
              />
              <span>–</span>
              <input
                type="number"
                min={fromPage}
                max={maxAvailable}
                value={toPage}
                onChange={(e) =>
                  setToPage(Math.max(fromPage, Math.min(maxAvailable, Number(e.target.value) || fromPage)))
                }
                className="w-12 rounded bg-white/15 px-1 text-center font-mono outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => setIncludeHarakat((v) => !v)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                includeHarakat
                  ? 'border-gold-400 bg-gold-500/20 text-gold-200'
                  : 'border-white/15 text-white/80'
              }`}
            >
              {includeHarakat ? 'Berharakat' : 'Gundul'}
            </button>

            <button
              type="button"
              onClick={() => void prepareAndPrint()}
              disabled={Boolean(progress && progress.done < progress.total)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gold-500 px-4 py-1.5 font-bold text-emerald-950 transition hover:bg-gold-400 disabled:opacity-60"
            >
              {progress && progress.done < progress.total ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : readyToPrint ? (
                <Printer className="h-3.5 w-3.5" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              {readyToPrint ? 'Cetak / Simpan PDF' : 'Siapkan & Unduh PDF'}
            </button>
          </div>
        </div>

        {/* Realtime Progress Bar 0% → 100% */}
        {progress ? (
          <div className="mx-auto mt-2.5 max-w-4xl">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5">
                {pct >= 100 ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-300" />
                )}
                {progress.status}
              </span>
              <span className="font-mono font-bold text-gold-300">{pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <motion.div
                className="h-full rounded-full bg-gold-400"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.25 }}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Print Preview & Vector B5 Book Sheets */}
      <main className="mx-auto max-w-[176mm] space-y-6 px-3 py-6 sm:px-0">
        {/* 1. Ornamental Cover Page */}
        <section
          dir="rtl"
          className="print-sheet flex min-h-[220mm] flex-col items-center justify-between rounded-sm border-4 border-double border-[#0f3d2f] bg-white p-12 text-center shadow-lg"
        >
          <p lang="ar" className="font-arab text-lg text-[#8c6b29]">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
          <div>
            <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-[#6d5c40] uppercase">
              {book.categoryNameId}
            </p>
            <h1 lang="ar" className="font-arab text-4xl font-bold leading-[1.6] text-[#0c3125]">
              {book.titleAr}
            </h1>
            <div className="mx-auto my-6 w-28 border-t-2 border-[#b99344]" />
            <p lang="ar" className="font-arab text-2xl font-semibold text-[#3f3526]">
              تأليف: {book.authorNameAr}
            </p>
          </div>
          <div className="text-xs text-[#6d5c40]">
            <p className="font-display text-sm font-bold tracking-wider text-[#0f3d2f]">
              NAHDLATUT TURATS
            </p>
            <p className="mt-1">
              Jilid {volumeNumber} · Halaman {fromPage}–{toPage} ·{' '}
              {editionCode.toUpperCase()}
            </p>
          </div>
        </section>

        {/* 2. Bibliography / Identity Card */}
        {parsedInfo.length > 0 ? (
          <section
            dir="rtl"
            className="print-sheet rounded-sm border border-[#d6c9ae] bg-white p-10 shadow-md"
          >
            <h2 className="font-arab mb-5 border-b border-[#b99344]/50 pb-2 text-center text-2xl font-bold text-[#0c3125]">
              بِطَاقَةُ الْكِتَابِ
            </h2>
            <dl className="space-y-3 text-right">
              {parsedInfo.map((row, idx) => (
                <div
                  key={`${row.key}-${idx}`}
                  className="print-avoid-break rounded border border-[#e3dac7] px-4 py-2.5"
                >
                  <dt className="font-arab text-sm font-bold text-[#0f3d2f]">{row.labelAr}</dt>
                  <dd className="font-arab mt-0.5 text-[15px] leading-[1.8]">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {/* 3. Precision Deduplicated Table of Contents (Fihris) */}
        {uniqueToc.length > 0 ? (
          <section
            dir="rtl"
            className="print-sheet rounded-sm border border-[#d6c9ae] bg-white p-10 shadow-md"
          >
            <h2 className="font-arab mb-5 border-b border-[#b99344]/50 pb-2 text-center text-2xl font-bold text-[#0c3125]">
              فِهْرِسُ الْمَوْضُوعَاتِ
            </h2>
            <ul className="divide-y divide-[#ebe4d4]">
              {uniqueToc.map((item) => (
                <li
                  key={item.id}
                  className="print-avoid-break flex items-baseline justify-between gap-4 py-1.5"
                  style={{ paddingRight: `${Math.max(0, item.level - 1) * 18}px` }}
                >
                  <span lang="ar" className="font-arab text-[15px]">
                    {item.titleAr}
                  </span>
                  <span className="font-arab shrink-0 text-sm text-[#6d5c40]">
                    ص {toArabicIndicNumber(item.pageNumber)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* 4. Vector Content Pages */}
        {selectedPages.map((pg) => {
          const matan = pg.matanAr
            ? includeHarakat
              ? pg.matanAr
              : stripArabicDiacritics(pg.matanAr)
            : null;
          const body = includeHarakat ? pg.syarahAr : stripArabicDiacritics(pg.syarahAr);
          const footnotes = pg.footnotesAr
            ? includeHarakat
              ? pg.footnotesAr
              : stripArabicDiacritics(pg.footnotesAr)
            : null;

          return (
            <article
              key={pg.id}
              dir="rtl"
              lang="ar"
              className="print-sheet rounded-sm border border-[#d6c9ae] bg-white px-10 py-8 shadow-md"
            >
              <header className="mb-4 flex items-center justify-between border-b border-[#b99344]/40 pb-2 text-sm text-[#6d5c40]">
                <span className="font-arab">{book.titleAr}</span>
                <span className="font-arab font-bold">
                  ص {toArabicIndicNumber(pg.pageNumber)}
                </span>
              </header>

              {matan ? (
                <p className="font-arab mb-4 border-b border-[#d9ceb5] pb-3 text-justify text-[18px] font-semibold leading-[1.95] text-[#0c3125]">
                  {matan}
                </p>
              ) : null}

              <div className="font-arab whitespace-pre-line text-justify text-[16.5px] leading-[2.05]">
                {body}
              </div>

              {footnotes ? (
                <footer className="print-avoid-break mt-6 border-t border-[#d9ceb5] pt-3 text-justify text-[12.5px] leading-[1.7] text-[#594d3a]">
                  {footnotes}
                </footer>
              ) : null}
            </article>
          );
        })}
      </main>
    </div>
  );
}
